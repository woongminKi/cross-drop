import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:path_provider/path_provider.dart';
import 'package:gal/gal.dart';
import '../models/device.dart';
import '../models/file_metadata.dart';
import '../models/transfer_session.dart';

typedef TransferRequestHandler = Future<bool> Function(
    Device sender, List<FileMetadata> files);
typedef TransferProgressHandler = void Function(
    String sessionId, double progress, int currentFileIndex);
typedef ClipboardReceiveHandler = Future<bool> Function(Device sender, String text);

/// HTTP-based file transfer server
class TransferServer {
  static const int _port = 53318;

  HttpServer? _server;
  final _sessions = <String, TransferSession>{};
  Device? _currentDevice;

  TransferRequestHandler? onTransferRequest;
  TransferProgressHandler? onTransferProgress;
  ClipboardReceiveHandler? onClipboardReceived;

  void setCurrentDevice(Device device) {
    _currentDevice = device;
  }

  final _sessionController = StreamController<TransferSession>.broadcast();
  Stream<TransferSession> get sessionStream => _sessionController.stream;

  Future<void> start() async {
    try {
      _server = await HttpServer.bind(InternetAddress.anyIPv4, _port);
      _server!.listen(_handleRequest);
      print('Transfer server started on port $_port');
    } catch (e) {
      print('Failed to start transfer server: $e');
    }
  }

  Future<void> _handleRequest(HttpRequest request) async {
    final path = request.uri.path;
    final method = request.method;

    try {
      if (method == 'GET' && path == '/device/info') {
        await _handleDeviceInfo(request);
      } else if (method == 'POST' && path == '/transfer/request') {
        await _handleTransferRequest(request);
      } else if (method == 'POST' && path.startsWith('/transfer/') && path.endsWith('/accept')) {
        await _handleTransferAccept(request);
      } else if (method == 'POST' && path.startsWith('/transfer/') && path.endsWith('/reject')) {
        await _handleTransferReject(request);
      } else if (method == 'POST' && path.startsWith('/transfer/') && path.endsWith('/file')) {
        await _handleFileUpload(request);
      } else if (method == 'POST' && path == '/clipboard') {
        await _handleClipboard(request);
      } else {
        request.response.statusCode = HttpStatus.notFound;
        request.response.write('Not Found');
      }
    } catch (e) {
      request.response.statusCode = HttpStatus.internalServerError;
      request.response.write('Error: $e');
    } finally {
      await request.response.close();
    }
  }

  Future<void> _handleDeviceInfo(HttpRequest request) async {
    if (_currentDevice == null) {
      request.response.statusCode = HttpStatus.serviceUnavailable;
      request.response.write(jsonEncode({'error': 'Device not ready'}));
      return;
    }

    request.response.statusCode = HttpStatus.ok;
    request.response.headers.contentType = ContentType.json;
    request.response.write(jsonEncode({
      'type': 'device_info',
      'device': _currentDevice!.toJson(),
    }));
  }

  Future<void> _handleTransferRequest(HttpRequest request) async {
    final body = await utf8.decoder.bind(request).join();
    final json = jsonDecode(body) as Map<String, dynamic>;

    final sender = Device.fromJson(json['sender'] as Map<String, dynamic>);
    final files = (json['files'] as List)
        .map((f) => FileMetadata.fromJson(f as Map<String, dynamic>))
        .toList();
    final sessionId = json['sessionId'] as String;

    // Ask user for permission
    final accepted = await onTransferRequest?.call(sender, files) ?? false;

    if (accepted) {
      request.response.statusCode = HttpStatus.ok;
      request.response.write(jsonEncode({'status': 'accepted', 'sessionId': sessionId}));
    } else {
      request.response.statusCode = HttpStatus.forbidden;
      request.response.write(jsonEncode({'status': 'rejected'}));
    }
  }

  Future<void> _handleTransferAccept(HttpRequest request) async {
    final sessionId = _extractSessionId(request.uri.path);
    if (sessionId != null && _sessions.containsKey(sessionId)) {
      final session = _sessions[sessionId]!.copyWith(status: TransferStatus.accepted);
      _sessions[sessionId] = session;
      _sessionController.add(session);
      request.response.statusCode = HttpStatus.ok;
    } else {
      request.response.statusCode = HttpStatus.notFound;
    }
  }

  Future<void> _handleTransferReject(HttpRequest request) async {
    final sessionId = _extractSessionId(request.uri.path);
    if (sessionId != null && _sessions.containsKey(sessionId)) {
      final session = _sessions[sessionId]!.copyWith(status: TransferStatus.rejected);
      _sessions[sessionId] = session;
      _sessionController.add(session);
      request.response.statusCode = HttpStatus.ok;
    } else {
      request.response.statusCode = HttpStatus.notFound;
    }
  }

  Future<void> _handleFileUpload(HttpRequest request) async {
    final sessionId = _extractSessionId(request.uri.path);
    if (sessionId == null) {
      request.response.statusCode = HttpStatus.badRequest;
      return;
    }

    final fileName = Uri.decodeComponent(request.headers.value('X-File-Name') ?? 'unknown');
    final fileSize = int.tryParse(request.headers.value('X-File-Size') ?? '0') ?? 0;
    final fileIndex = int.tryParse(request.headers.value('X-File-Index') ?? '0') ?? 0;
    final totalFiles = int.tryParse(request.headers.value('X-Total-Files') ?? '1') ?? 1;

    // Check if file is image or video
    final lowerFileName = fileName.toLowerCase();
    final isImage = lowerFileName.endsWith('.jpg') ||
        lowerFileName.endsWith('.jpeg') ||
        lowerFileName.endsWith('.png') ||
        lowerFileName.endsWith('.gif') ||
        lowerFileName.endsWith('.webp') ||
        lowerFileName.endsWith('.bmp') ||
        lowerFileName.endsWith('.heic') ||
        lowerFileName.endsWith('.heif');
    final isVideo = lowerFileName.endsWith('.mp4') ||
        lowerFileName.endsWith('.mov') ||
        lowerFileName.endsWith('.avi') ||
        lowerFileName.endsWith('.mkv') ||
        lowerFileName.endsWith('.webm') ||
        lowerFileName.endsWith('.3gp');
    final isMedia = isImage || isVideo;

    // On Android and iOS, save media files directly to gallery/Photos app
    if ((Platform.isAndroid || Platform.isIOS) && isMedia) {
      print('Saving media file to gallery: $fileName');

      // Collect all bytes
      final bytes = <int>[];
      int receivedBytes = 0;

      await for (final chunk in request) {
        bytes.addAll(chunk);
        receivedBytes += chunk.length;

        final fileProgress = receivedBytes / fileSize;
        final totalProgress = (fileIndex + fileProgress) / totalFiles;
        onTransferProgress?.call(sessionId, totalProgress, fileIndex);
      }

      // Save to gallery using Gal package
      try {
        // First save to temp file
        final tempDir = await getTemporaryDirectory();
        final tempFile = File('${tempDir.path}/$fileName');
        await tempFile.writeAsBytes(bytes);

        // Save to gallery
        if (isImage) {
          await Gal.putImage(tempFile.path, album: 'CrossDrop');
        } else {
          await Gal.putVideo(tempFile.path, album: 'CrossDrop');
        }

        // Clean up temp file
        await tempFile.delete();

        print('Gallery save successful: $fileName');

        request.response.statusCode = HttpStatus.ok;
        request.response.write(jsonEncode({
          'status': 'success',
          'path': 'Gallery/CrossDrop',
        }));
        return;
      } catch (e) {
        print('Failed to save to gallery: $e, falling back to file save');
        // Fall through to regular file save
      }
    }

    // Regular file save for non-media or non-Android
    Directory crossDropDir;
    try {
      if (Platform.isAndroid) {
        final downloadDir = await getExternalStorageDirectory();
        crossDropDir = Directory('${downloadDir?.path ?? (await getApplicationDocumentsDirectory()).path}/CrossDrop');
      } else {
        final downloadDir = await getDownloadsDirectory() ?? await getApplicationDocumentsDirectory();
        crossDropDir = Directory('${downloadDir.path}/CrossDrop');
      }

      if (!await crossDropDir.exists()) {
        await crossDropDir.create(recursive: true);
      }
    } catch (e) {
      final appDir = await getApplicationDocumentsDirectory();
      crossDropDir = Directory('${appDir.path}/CrossDrop');
      if (!await crossDropDir.exists()) {
        await crossDropDir.create(recursive: true);
      }
    }

    print('Saving file to: ${crossDropDir.path}/$fileName');

    final file = File('${crossDropDir.path}/$fileName');
    final sink = file.openWrite();

    int receivedBytes = 0;
    await for (final chunk in request) {
      sink.add(chunk);
      receivedBytes += chunk.length;

      final fileProgress = receivedBytes / fileSize;
      final totalProgress = (fileIndex + fileProgress) / totalFiles;
      onTransferProgress?.call(sessionId, totalProgress, fileIndex);
    }

    await sink.close();

    print('File saved successfully: ${file.path}');

    request.response.statusCode = HttpStatus.ok;
    request.response.write(jsonEncode({
      'status': 'success',
      'path': file.path,
    }));
  }

  Future<void> _handleClipboard(HttpRequest request) async {
    // Clipboard sync is text-only; cap the body at 1 MiB.
    // contentLength is -1 when the header is absent — reject that too,
    // otherwise the cap is bypassed into an unbounded read.
    if (request.contentLength < 0 || request.contentLength > 1024 * 1024) {
      request.response.statusCode = HttpStatus.badRequest;
      request.response.write(jsonEncode({'status': 'invalid'}));
      return;
    }

    final body = await utf8.decoder.bind(request).join();

    final Map<String, dynamic>? senderJson;
    final String text;
    try {
      final json = jsonDecode(body) as Map<String, dynamic>;
      senderJson = json['sender'] as Map<String, dynamic>?;
      text = json['text'] as String? ?? '';
    } on FormatException {
      request.response.statusCode = HttpStatus.badRequest;
      request.response.write(jsonEncode({'status': 'invalid'}));
      return;
    } on TypeError {
      request.response.statusCode = HttpStatus.badRequest;
      request.response.write(jsonEncode({'status': 'invalid'}));
      return;
    }

    if (senderJson == null || text.isEmpty) {
      request.response.statusCode = HttpStatus.badRequest;
      request.response.write(jsonEncode({'status': 'invalid'}));
      return;
    }

    final sender = Device.fromJson(senderJson);
    final accepted = await onClipboardReceived?.call(sender, text) ?? false;

    if (accepted) {
      request.response.statusCode = HttpStatus.ok;
      request.response.write(jsonEncode({'status': 'accepted'}));
    } else {
      request.response.statusCode = HttpStatus.forbidden;
      request.response.write(jsonEncode({'status': 'rejected'}));
    }
  }

  String? _extractSessionId(String path) {
    final regex = RegExp(r'/transfer/([^/]+)/');
    final match = regex.firstMatch(path);
    return match?.group(1);
  }

  void registerSession(TransferSession session) {
    _sessions[session.id] = session;
    _sessionController.add(session);
  }

  Future<void> stop() async {
    await _server?.close();
    await _sessionController.close();
  }
}
