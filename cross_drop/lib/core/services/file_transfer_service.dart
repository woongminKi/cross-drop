import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:uuid/uuid.dart';
import 'package:mime/mime.dart';
import '../models/device.dart';
import '../models/file_metadata.dart';
import '../models/transfer_session.dart';
import 'device_service.dart';

typedef ProgressCallback = void Function(double progress, int currentFileIndex);

class FileTransferService {
  static const _uuid = Uuid();

  final _activeTransfers = <String, TransferSession>{};
  final _transferController = StreamController<TransferSession>.broadcast();

  Stream<TransferSession> get transferStream => _transferController.stream;

  Future<TransferSession?> sendFiles({
    required Device targetDevice,
    required List<String> filePaths,
    ProgressCallback? onProgress,
  }) async {
    final currentDevice = await DeviceService.getCurrentDevice();
    final sessionId = _uuid.v4();

    // Build file metadata
    final files = <FileMetadata>[];
    for (final path in filePaths) {
      final file = File(path);
      if (await file.exists()) {
        final stat = await file.stat();
        final mimeType = lookupMimeType(path) ?? 'application/octet-stream';
        files.add(FileMetadata(
          id: _uuid.v4(),
          name: file.uri.pathSegments.last,
          size: stat.size,
          mimeType: mimeType,
          path: path,
        ));
      }
    }

    if (files.isEmpty) return null;

    final session = TransferSession(
      id: sessionId,
      sender: currentDevice,
      receiver: targetDevice,
      files: files,
      status: TransferStatus.pending,
      createdAt: DateTime.now(),
    );

    _activeTransfers[sessionId] = session;
    _transferController.add(session);

    // Request transfer permission
    try {
      final client = HttpClient();
      final request = await client.postUrl(
        Uri.parse('http://${targetDevice.ip}:53318/transfer/request'),
      );

      request.headers.contentType = ContentType.json;
      request.write(jsonEncode({
        'sessionId': sessionId,
        'sender': currentDevice.toJson(),
        'files': files.map((f) => f.toJson()).toList(),
      }));

      final response = await request.close();
      final responseBody = await utf8.decoder.bind(response).join();
      final responseJson = jsonDecode(responseBody) as Map<String, dynamic>;

      if (response.statusCode == HttpStatus.ok &&
          responseJson['status'] == 'accepted') {
        // Start file transfer
        await _transferFiles(session, targetDevice, onProgress);
        return _activeTransfers[sessionId];
      } else {
        // Transfer rejected
        final rejectedSession = session.copyWith(status: TransferStatus.rejected);
        _activeTransfers[sessionId] = rejectedSession;
        _transferController.add(rejectedSession);
        return rejectedSession;
      }
    } catch (e) {
      final failedSession = session.copyWith(
        status: TransferStatus.failed,
        errorMessage: e.toString(),
      );
      _activeTransfers[sessionId] = failedSession;
      _transferController.add(failedSession);
      return failedSession;
    }
  }

  Future<void> _transferFiles(
    TransferSession session,
    Device targetDevice,
    ProgressCallback? onProgress,
  ) async {
    var updatedSession = session.copyWith(status: TransferStatus.transferring);
    _activeTransfers[session.id] = updatedSession;
    _transferController.add(updatedSession);

    try {
      for (int i = 0; i < session.files.length; i++) {
        final fileMetadata = session.files[i];
        final file = File(fileMetadata.path!);

        updatedSession = updatedSession.copyWith(currentFileIndex: i);
        _activeTransfers[session.id] = updatedSession;
        _transferController.add(updatedSession);

        final client = HttpClient();
        final request = await client.postUrl(
          Uri.parse('http://${targetDevice.ip}:53318/transfer/${session.id}/file'),
        );

        request.headers.set('X-File-Name', Uri.encodeComponent(fileMetadata.name));
        request.headers.set('X-File-Size', fileMetadata.size.toString());
        request.headers.set('X-File-Index', i.toString());
        request.headers.set('X-Total-Files', session.files.length.toString());
        request.headers.contentType = ContentType.binary;

        // Stream file content
        final fileStream = file.openRead();
        int sentBytes = 0;

        await for (final chunk in fileStream) {
          request.add(chunk);
          sentBytes += chunk.length;

          final fileProgress = sentBytes / fileMetadata.size;
          final totalProgress = (i + fileProgress) / session.files.length;

          updatedSession = updatedSession.copyWith(progress: totalProgress);
          _activeTransfers[session.id] = updatedSession;
          _transferController.add(updatedSession);

          onProgress?.call(totalProgress, i);
        }

        final response = await request.close();
        if (response.statusCode != HttpStatus.ok) {
          throw Exception('Failed to upload file: ${fileMetadata.name}');
        }
      }

      // Transfer completed
      updatedSession = updatedSession.copyWith(
        status: TransferStatus.completed,
        progress: 1.0,
      );
      _activeTransfers[session.id] = updatedSession;
      _transferController.add(updatedSession);
    } catch (e) {
      updatedSession = updatedSession.copyWith(
        status: TransferStatus.failed,
        errorMessage: e.toString(),
      );
      _activeTransfers[session.id] = updatedSession;
      _transferController.add(updatedSession);
    }
  }

  void cancelTransfer(String sessionId) {
    final session = _activeTransfers[sessionId];
    if (session != null && session.status.isActive) {
      final cancelledSession = session.copyWith(status: TransferStatus.cancelled);
      _activeTransfers[sessionId] = cancelledSession;
      _transferController.add(cancelledSession);
    }
  }

  TransferSession? getSession(String sessionId) => _activeTransfers[sessionId];

  void dispose() {
    _transferController.close();
  }
}
