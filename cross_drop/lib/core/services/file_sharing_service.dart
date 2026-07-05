import 'dart:async';
import 'dart:io';

/// Service to manage files being shared
class FileSharingService {
  static final FileSharingService _instance = FileSharingService._internal();
  static FileSharingService get instance => _instance;
  FileSharingService._internal();

  final List<SharedFile> _sharedFiles = [];
  final _controller = StreamController<List<SharedFile>>.broadcast();

  Stream<List<SharedFile>> get sharedFilesStream => _controller.stream;
  List<SharedFile> get sharedFiles => List.unmodifiable(_sharedFiles);

  /// Add files to share
  Future<void> addFiles(List<String> filePaths) async {
    for (final path in filePaths) {
      final file = File(path);
      if (await file.exists()) {
        final stat = await file.stat();
        final id = DateTime.now().millisecondsSinceEpoch.toString() +
                   _sharedFiles.length.toString();

        _sharedFiles.add(SharedFile(
          id: id,
          path: path,
          name: path.split('/').last,
          size: stat.size,
          mimeType: _getMimeType(path),
          addedAt: DateTime.now(),
        ));
      }
    }
    _controller.add(_sharedFiles);
  }

  /// Remove a shared file
  void removeFile(String id) {
    _sharedFiles.removeWhere((f) => f.id == id);
    _controller.add(_sharedFiles);
  }

  /// Clear all shared files
  void clearFiles() {
    _sharedFiles.clear();
    _controller.add(_sharedFiles);
  }

  /// Get file by ID
  SharedFile? getFileById(String id) {
    try {
      return _sharedFiles.firstWhere((f) => f.id == id);
    } catch (_) {
      return null;
    }
  }

  String _getMimeType(String path) {
    final ext = path.split('.').last.toLowerCase();
    switch (ext) {
      // Images
      case 'jpg':
      case 'jpeg':
        return 'image/jpeg';
      case 'png':
        return 'image/png';
      case 'gif':
        return 'image/gif';
      case 'webp':
        return 'image/webp';
      case 'svg':
        return 'image/svg+xml';
      case 'bmp':
        return 'image/bmp';
      case 'ico':
        return 'image/x-icon';
      // Videos
      case 'mp4':
        return 'video/mp4';
      case 'mov':
        return 'video/quicktime';
      case 'avi':
        return 'video/x-msvideo';
      case 'webm':
        return 'video/webm';
      case 'mkv':
        return 'video/x-matroska';
      // Audio
      case 'mp3':
        return 'audio/mpeg';
      case 'wav':
        return 'audio/wav';
      case 'aac':
        return 'audio/aac';
      case 'ogg':
        return 'audio/ogg';
      case 'flac':
        return 'audio/flac';
      // Documents
      case 'pdf':
        return 'application/pdf';
      case 'doc':
        return 'application/msword';
      case 'docx':
        return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      case 'xls':
        return 'application/vnd.ms-excel';
      case 'xlsx':
        return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      case 'ppt':
        return 'application/vnd.ms-powerpoint';
      case 'pptx':
        return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
      case 'txt':
        return 'text/plain';
      case 'csv':
        return 'text/csv';
      case 'json':
        return 'application/json';
      case 'xml':
        return 'application/xml';
      case 'html':
        return 'text/html';
      case 'css':
        return 'text/css';
      case 'js':
        return 'application/javascript';
      // Archives
      case 'zip':
        return 'application/zip';
      case 'rar':
        return 'application/vnd.rar';
      case '7z':
        return 'application/x-7z-compressed';
      case 'tar':
        return 'application/x-tar';
      case 'gz':
        return 'application/gzip';
      default:
        return 'application/octet-stream';
    }
  }

  void dispose() {
    _controller.close();
  }
}

class SharedFile {
  final String id;
  final String path;
  final String name;
  final int size;
  final String mimeType;
  final DateTime addedAt;

  SharedFile({
    required this.id,
    required this.path,
    required this.name,
    required this.size,
    required this.mimeType,
    required this.addedAt,
  });

  bool get isImage => mimeType.startsWith('image/');
  bool get isVideo => mimeType.startsWith('video/');
  bool get isAudio => mimeType.startsWith('audio/');
  bool get isPdf => mimeType == 'application/pdf';

  String get sizeFormatted {
    if (size < 1024) return '$size B';
    if (size < 1024 * 1024) return '${(size / 1024).toStringAsFixed(1)} KB';
    if (size < 1024 * 1024 * 1024) {
      return '${(size / (1024 * 1024)).toStringAsFixed(1)} MB';
    }
    return '${(size / (1024 * 1024 * 1024)).toStringAsFixed(1)} GB';
  }

  String get icon {
    if (isImage) return '🖼️';
    if (isVideo) return '🎬';
    if (isAudio) return '🎵';
    if (isPdf) return '📄';
    if (mimeType.contains('zip') || mimeType.contains('archive')) return '📦';
    if (mimeType.contains('word') || mimeType.contains('document')) return '📝';
    if (mimeType.contains('excel') || mimeType.contains('sheet')) return '📊';
    if (mimeType.contains('powerpoint') || mimeType.contains('presentation')) return '📽️';
    return '📁';
  }
}
