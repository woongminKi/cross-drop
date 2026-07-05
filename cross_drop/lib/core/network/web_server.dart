import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:path_provider/path_provider.dart';
import '../models/device.dart';
import '../services/file_sharing_service.dart';
import '../services/settings_service.dart';

/// Web server for sharing files via browser (bidirectional)
class WebServer {
  static const int port = 53319;

  HttpServer? _server;
  Device? _currentDevice;
  final _receivedFilesController = StreamController<String>.broadcast();

  Stream<String> get receivedFilesStream => _receivedFilesController.stream;

  Future<void> start(Device device) async {
    _currentDevice = device;

    try {
      await _server?.close(force: true);
      _server = await HttpServer.bind(InternetAddress.anyIPv4, port);
      _server!.listen(_handleRequest);
      print('WebServer started on port $port');
    } catch (e) {
      print('WebServer failed to start: $e');
    }
  }

  Future<void> _handleRequest(HttpRequest request) async {
    request.response.headers.add('Access-Control-Allow-Origin', '*');
    request.response.headers.add('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    request.response.headers.add('Access-Control-Allow-Headers', 'Content-Type');

    if (request.method == 'OPTIONS') {
      request.response.statusCode = HttpStatus.ok;
      await request.response.close();
      return;
    }

    final path = request.uri.path;

    try {
      if (path == '/' || path == '/index.html') {
        await _serveMainPage(request);
      } else if (path == '/api/files') {
        await _serveFileList(request);
      } else if (path == '/api/upload' && request.method == 'POST') {
        await _handleFileUpload(request);
      } else if (path.startsWith('/download/')) {
        await _serveFileDownload(request);
      } else if (path.startsWith('/preview/')) {
        await _serveFilePreview(request);
      } else {
        request.response.statusCode = HttpStatus.notFound;
        request.response.headers.contentType = ContentType.html;
        request.response.write(_getNotFoundPage());
      }
    } catch (e) {
      request.response.statusCode = HttpStatus.internalServerError;
      request.response.write('Error: $e');
    }

    await request.response.close();
  }

  Future<void> _serveMainPage(HttpRequest request) async {
    request.response.headers.contentType = ContentType.html;
    request.response.write(_getMainPage());
  }

  Future<void> _serveFileList(HttpRequest request) async {
    final files = FileSharingService.instance.sharedFiles;
    final fileList = files.map((f) => {
      'id': f.id,
      'name': f.name,
      'size': f.size,
      'sizeFormatted': f.sizeFormatted,
      'mimeType': f.mimeType,
      'icon': f.icon,
      'isImage': f.isImage,
      'isVideo': f.isVideo,
    }).toList();

    request.response.headers.contentType = ContentType.json;
    request.response.write(jsonEncode({
      'device': _currentDevice?.name ?? 'CrossDrop',
      'files': fileList,
      'count': fileList.length,
    }));
  }

  Future<void> _handleFileUpload(HttpRequest request) async {
    try {
      String savePath;
      try {
        savePath = SettingsService.instance.settings.savePath;
      } catch (_) {
        final downloadDir = await getDownloadsDirectory();
        savePath = '${downloadDir?.path ?? '/tmp'}/CrossDrop';
      }

      final saveDir = Directory(savePath);
      if (!await saveDir.exists()) {
        await saveDir.create(recursive: true);
      }

      final contentType = request.headers.contentType;
      if (contentType == null || !contentType.mimeType.contains('multipart')) {
        request.response.statusCode = HttpStatus.badRequest;
        request.response.write(jsonEncode({'error': 'Invalid content type'}));
        return;
      }

      final boundary = contentType.parameters['boundary'];
      if (boundary == null) {
        request.response.statusCode = HttpStatus.badRequest;
        request.response.write(jsonEncode({'error': 'No boundary'}));
        return;
      }

      final transformer = MimeMultipartTransformer(boundary);
      final parts = await transformer.bind(request).toList();
      final savedFiles = <String>[];

      for (final part in parts) {
        final contentDisposition = part.headers['content-disposition'];
        if (contentDisposition == null) continue;

        final filenameMatch = RegExp(r'filename="([^"]*)"').firstMatch(contentDisposition);
        if (filenameMatch == null) continue;

        var filename = filenameMatch.group(1) ?? 'unknown';
        filename = filename.replaceAll(RegExp(r'[/\\:]'), '_');

        final file = File('$savePath/$filename');
        final sink = file.openWrite();

        await for (final chunk in part) {
          sink.add(chunk);
        }

        await sink.close();
        savedFiles.add(filename);
        _receivedFilesController.add(file.path);
      }

      request.response.headers.contentType = ContentType.json;
      request.response.write(jsonEncode({
        'success': true,
        'files': savedFiles,
        'message': '${savedFiles.length}개 파일이 전송되었습니다',
        'savePath': savePath,
      }));
    } catch (e) {
      request.response.statusCode = HttpStatus.internalServerError;
      request.response.write(jsonEncode({'error': e.toString()}));
    }
  }

  Future<void> _serveFileDownload(HttpRequest request) async {
    final fileId = request.uri.path.replaceFirst('/download/', '');
    final sharedFile = FileSharingService.instance.getFileById(fileId);

    if (sharedFile == null) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('File not found');
      return;
    }

    final file = File(sharedFile.path);
    if (!await file.exists()) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('File no longer exists');
      return;
    }

    request.response.headers.contentType = ContentType.parse(sharedFile.mimeType);
    request.response.headers.add(
      'Content-Disposition',
      'attachment; filename="${Uri.encodeComponent(sharedFile.name)}"',
    );
    request.response.headers.contentLength = sharedFile.size;
    await request.response.addStream(file.openRead());
  }

  Future<void> _serveFilePreview(HttpRequest request) async {
    final fileId = request.uri.path.replaceFirst('/preview/', '');
    final sharedFile = FileSharingService.instance.getFileById(fileId);

    if (sharedFile == null) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('File not found');
      return;
    }

    final file = File(sharedFile.path);
    if (!await file.exists()) {
      request.response.statusCode = HttpStatus.notFound;
      request.response.write('File no longer exists');
      return;
    }

    request.response.headers.contentType = ContentType.parse(sharedFile.mimeType);
    request.response.headers.add(
      'Content-Disposition',
      'inline; filename="${Uri.encodeComponent(sharedFile.name)}"',
    );
    request.response.headers.contentLength = sharedFile.size;
    await request.response.addStream(file.openRead());
  }

  String _getMainPage() {
    final deviceName = _currentDevice?.name ?? 'CrossDrop';
    final files = FileSharingService.instance.sharedFiles;

    return '''
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>CrossDrop - $deviceName</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 16px;
        }
        .container { max-width: 500px; margin: 0 auto; }
        .header { text-align: center; color: white; margin-bottom: 20px; }
        .logo { font-size: 40px; margin-bottom: 4px; }
        h1 { font-size: 24px; font-weight: 700; }
        .device-badge {
            display: inline-block;
            background: rgba(255,255,255,0.2);
            padding: 6px 14px;
            border-radius: 16px;
            margin-top: 8px;
            font-size: 13px;
        }
        .tabs {
            display: flex;
            background: rgba(255,255,255,0.2);
            border-radius: 12px;
            padding: 4px;
            margin-bottom: 16px;
        }
        .tab {
            flex: 1;
            padding: 12px;
            text-align: center;
            color: white;
            border: none;
            background: none;
            border-radius: 10px;
            font-size: 15px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s;
        }
        .tab.active {
            background: white;
            color: #667eea;
        }
        .tab-content { display: none; }
        .tab-content.active { display: block; }
        .card {
            background: white;
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 8px 32px rgba(0,0,0,0.15);
        }
        .card-header {
            background: #f8f9fa;
            padding: 14px 16px;
            border-bottom: 1px solid #eee;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .card-header h2 { font-size: 15px; font-weight: 600; color: #333; }
        .badge {
            background: #667eea;
            color: white;
            padding: 3px 10px;
            border-radius: 10px;
            font-size: 12px;
            font-weight: 600;
        }
        .file-list { list-style: none; }
        .file-item {
            display: flex;
            align-items: center;
            padding: 14px 16px;
            border-bottom: 1px solid #f0f0f0;
        }
        .file-item:last-child { border-bottom: none; }
        .file-icon {
            width: 42px; height: 42px;
            background: #f0f4ff;
            border-radius: 10px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 20px;
            margin-right: 12px;
        }
        .file-info { flex: 1; min-width: 0; }
        .file-name {
            font-size: 14px;
            font-weight: 500;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .file-size { font-size: 12px; color: #888; margin-top: 2px; }
        .btn {
            padding: 10px 14px;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s;
        }
        .btn-primary {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
        }
        .btn-sm { padding: 8px 12px; font-size: 13px; }
        .empty-state {
            padding: 40px 20px;
            text-align: center;
            color: #888;
        }
        .empty-icon { font-size: 48px; margin-bottom: 12px; opacity: 0.5; }
        .upload-area {
            border: 2px dashed #ddd;
            border-radius: 12px;
            padding: 32px 16px;
            text-align: center;
            cursor: pointer;
            transition: all 0.2s;
            margin: 16px;
        }
        .upload-area:hover, .upload-area.dragover {
            border-color: #667eea;
            background: #f8f9ff;
        }
        .upload-icon { font-size: 40px; margin-bottom: 12px; }
        .upload-text { font-size: 14px; color: #666; }
        .upload-text strong { color: #667eea; }
        input[type="file"] { display: none; }
        .selected-files { padding: 0 16px 16px; }
        .selected-file {
            display: flex;
            align-items: center;
            padding: 10px 12px;
            background: #f5f5f5;
            border-radius: 8px;
            margin-bottom: 8px;
        }
        .selected-file .name { flex: 1; font-size: 13px; margin-left: 8px; }
        .selected-file .remove {
            background: none;
            border: none;
            font-size: 16px;
            cursor: pointer;
            padding: 4px;
        }
        .upload-btn-container { padding: 16px; border-top: 1px solid #eee; }
        .upload-btn-container .btn { width: 100%; padding: 14px; font-size: 16px; }
        .progress-container { padding: 16px; display: none; }
        .progress-bar {
            height: 6px;
            background: #eee;
            border-radius: 3px;
            overflow: hidden;
        }
        .progress-fill {
            height: 100%;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            width: 0%;
            transition: width 0.3s;
        }
        .progress-text { text-align: center; margin-top: 8px; font-size: 13px; color: #666; }
        .status {
            margin: 16px;
            padding: 14px;
            border-radius: 10px;
            text-align: center;
            display: none;
        }
        .status.success { display: block; background: #d4edda; color: #155724; }
        .status.error { display: block; background: #f8d7da; color: #721c24; }
        .toast {
            position: fixed;
            bottom: 20px;
            left: 50%;
            transform: translateX(-50%) translateY(100px);
            background: #333;
            color: white;
            padding: 12px 24px;
            border-radius: 25px;
            font-size: 14px;
            transition: transform 0.3s;
            z-index: 1000;
        }
        .toast.show { transform: translateX(-50%) translateY(0); }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="logo">📲</div>
            <h1>CrossDrop</h1>
            <div class="device-badge">💻 $deviceName</div>
        </div>

        <div class="tabs">
            <button class="tab active" onclick="showTab('download')">📥 받기</button>
            <button class="tab" onclick="showTab('upload')">📤 보내기</button>
        </div>

        <!-- Download Tab -->
        <div id="download-tab" class="tab-content active">
            <div class="card">
                <div class="card-header">
                    <h2>공유된 파일</h2>
                    <span class="badge" id="fileCount">${files.length}개</span>
                </div>
                <ul class="file-list" id="fileList">
                    ${_generateFileListHtml(files)}
                </ul>
                ${files.isNotEmpty ? '''
                <div style="padding: 16px; border-top: 1px solid #eee;">
                    <button class="btn btn-primary" style="width: 100%;" onclick="downloadAll()">
                        📥 모든 파일 다운로드
                    </button>
                </div>
                ''' : ''}
            </div>
        </div>

        <!-- Upload Tab -->
        <div id="upload-tab" class="tab-content">
            <div class="card">
                <div class="card-header">
                    <h2>$deviceName 으로 파일 보내기</h2>
                </div>
                <div class="upload-area" id="dropZone">
                    <div class="upload-icon">📁</div>
                    <div class="upload-text">
                        파일을 여기에 끌어다 놓거나<br>
                        <strong>탭하여 선택</strong>하세요
                    </div>
                    <input type="file" id="fileInput" multiple>
                </div>
                <div class="selected-files" id="selectedFiles"></div>
                <div class="progress-container" id="progressContainer">
                    <div class="progress-bar">
                        <div class="progress-fill" id="progressFill"></div>
                    </div>
                    <div class="progress-text" id="progressText">업로드 중...</div>
                </div>
                <div class="upload-btn-container" id="uploadBtnContainer" style="display: none;">
                    <button class="btn btn-primary" id="uploadBtn" onclick="uploadFiles()">
                        📤 파일 보내기
                    </button>
                </div>
                <div class="status" id="uploadStatus"></div>
            </div>
        </div>
    </div>

    <div class="toast" id="toast"></div>

    <script>
        let selectedFiles = [];

        function showTab(tab) {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

            if (tab === 'download') {
                document.querySelectorAll('.tab')[0].classList.add('active');
                document.getElementById('download-tab').classList.add('active');
            } else {
                document.querySelectorAll('.tab')[1].classList.add('active');
                document.getElementById('upload-tab').classList.add('active');
            }
        }

        // Download functions
        function downloadFile(id, name) {
            const a = document.createElement('a');
            a.href = '/download/' + id;
            a.download = name;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showToast('다운로드: ' + name);
        }

        function downloadAll() {
            const items = document.querySelectorAll('.file-item[data-id]');
            let delay = 0;
            items.forEach(item => {
                setTimeout(() => downloadFile(item.dataset.id, item.dataset.name), delay);
                delay += 500;
            });
        }

        // Upload functions
        const dropZone = document.getElementById('dropZone');
        const fileInput = document.getElementById('fileInput');

        dropZone.addEventListener('click', () => fileInput.click());
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            addFiles(e.dataTransfer.files);
        });
        fileInput.addEventListener('change', (e) => addFiles(e.target.files));

        function addFiles(files) {
            for (let f of files) {
                if (!selectedFiles.find(sf => sf.name === f.name && sf.size === f.size)) {
                    selectedFiles.push(f);
                }
            }
            renderSelectedFiles();
        }

        function renderSelectedFiles() {
            const container = document.getElementById('selectedFiles');
            const btnContainer = document.getElementById('uploadBtnContainer');

            if (selectedFiles.length === 0) {
                container.innerHTML = '';
                btnContainer.style.display = 'none';
                return;
            }

            btnContainer.style.display = 'block';
            container.innerHTML = selectedFiles.map((f, i) => \`
                <div class="selected-file">
                    <span>\${getIcon(f.type)}</span>
                    <span class="name">\${f.name}</span>
                    <button class="remove" onclick="removeFile(\${i})">✕</button>
                </div>
            \`).join('');
        }

        function removeFile(index) {
            selectedFiles.splice(index, 1);
            renderSelectedFiles();
        }

        function getIcon(type) {
            if (type.startsWith('image/')) return '🖼️';
            if (type.startsWith('video/')) return '🎬';
            if (type.startsWith('audio/')) return '🎵';
            if (type.includes('pdf')) return '📄';
            return '📁';
        }

        function uploadFiles() {
            if (selectedFiles.length === 0) return;

            const formData = new FormData();
            selectedFiles.forEach(f => formData.append('files', f));

            const xhr = new XMLHttpRequest();
            const progress = document.getElementById('progressContainer');
            const fill = document.getElementById('progressFill');
            const text = document.getElementById('progressText');
            const status = document.getElementById('uploadStatus');
            const btn = document.getElementById('uploadBtn');

            btn.disabled = true;
            progress.style.display = 'block';
            status.className = 'status';

            xhr.upload.onprogress = (e) => {
                if (e.lengthComputable) {
                    const pct = Math.round((e.loaded / e.total) * 100);
                    fill.style.width = pct + '%';
                    text.textContent = pct + '% 완료';
                }
            };

            xhr.onload = () => {
                progress.style.display = 'none';
                btn.disabled = false;

                if (xhr.status === 200) {
                    const res = JSON.parse(xhr.responseText);
                    status.className = 'status success';
                    status.textContent = '✅ ' + res.message;
                    selectedFiles = [];
                    renderSelectedFiles();
                } else {
                    status.className = 'status error';
                    status.textContent = '❌ 전송 실패';
                }
            };

            xhr.onerror = () => {
                progress.style.display = 'none';
                btn.disabled = false;
                status.className = 'status error';
                status.textContent = '❌ 네트워크 오류';
            };

            xhr.open('POST', '/api/upload');
            xhr.send(formData);
        }

        function showToast(msg) {
            const toast = document.getElementById('toast');
            toast.textContent = msg;
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 2500);
        }

        // Auto-refresh file list
        setInterval(async () => {
            try {
                const res = await fetch('/api/files');
                const data = await res.json();
                document.getElementById('fileCount').textContent = data.count + '개';
            } catch (e) {}
        }, 5000);
    </script>
</body>
</html>
''';
  }

  String _generateFileListHtml(List<SharedFile> files) {
    if (files.isEmpty) {
      return '''
        <li class="empty-state">
            <div class="empty-icon">📭</div>
            <div>공유된 파일이 없습니다</div>
        </li>
      ''';
    }

    return files.map((file) => '''
      <li class="file-item" data-id="${file.id}" data-name="${_escapeHtml(file.name)}">
          <div class="file-icon">${file.icon}</div>
          <div class="file-info">
              <div class="file-name">${_escapeHtml(file.name)}</div>
              <div class="file-size">${file.sizeFormatted}</div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="downloadFile('${file.id}', '${_escapeHtml(file.name)}')">📥</button>
      </li>
    ''').join('');
  }

  String _escapeHtml(String text) {
    return text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
  }

  String _getNotFoundPage() {
    return '''
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>페이지를 찾을 수 없습니다</title>
    <style>
        body {
            font-family: -apple-system, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0;
            color: white;
            text-align: center;
        }
        h1 { margin-bottom: 8px; }
        a { color: white; margin-top: 16px; display: inline-block; }
    </style>
</head>
<body>
    <div>
        <h1>🔍 페이지를 찾을 수 없습니다</h1>
        <a href="/">홈으로</a>
    </div>
</body>
</html>
''';
  }

  String get webUrl => 'http://${_currentDevice?.ip ?? "localhost"}:$port';

  Future<void> stop() async {
    await _server?.close(force: true);
    await _receivedFilesController.close();
    _server = null;
  }
}

/// Binary-safe multipart transformer
class MimeMultipartTransformer extends StreamTransformerBase<List<int>, MimeMultipart> {
  final String boundary;
  MimeMultipartTransformer(this.boundary);

  @override
  Stream<MimeMultipart> bind(Stream<List<int>> stream) async* {
    final buffer = <int>[];
    await for (final chunk in stream) {
      buffer.addAll(chunk);
    }

    final boundaryBytes = utf8.encode('--$boundary');
    final headerEndMarker = utf8.encode('\r\n\r\n');

    int pos = 0;
    while (pos < buffer.length) {
      // Find boundary
      final boundaryStart = _indexOf(buffer, boundaryBytes, pos);
      if (boundaryStart == -1) break;

      pos = boundaryStart + boundaryBytes.length;

      // Skip \r\n after boundary
      if (pos + 2 <= buffer.length && buffer[pos] == 13 && buffer[pos + 1] == 10) {
        pos += 2;
      }

      // Check for end marker (--)
      if (pos + 2 <= buffer.length && buffer[pos] == 45 && buffer[pos + 1] == 45) {
        break;
      }

      // Find header end
      final headerEnd = _indexOf(buffer, headerEndMarker, pos);
      if (headerEnd == -1) break;

      // Parse headers (ASCII safe)
      final headerBytes = buffer.sublist(pos, headerEnd);
      final headerStr = utf8.decode(headerBytes);
      final headers = <String, String>{};
      for (final line in headerStr.split('\r\n')) {
        final colonIndex = line.indexOf(':');
        if (colonIndex != -1) {
          headers[line.substring(0, colonIndex).trim().toLowerCase()] =
              line.substring(colonIndex + 1).trim();
        }
      }

      // Body starts after \r\n\r\n
      final bodyStart = headerEnd + 4;

      // Find next boundary for body end
      final nextBoundary = _indexOf(buffer, boundaryBytes, bodyStart);
      int bodyEnd;
      if (nextBoundary == -1) {
        bodyEnd = buffer.length;
      } else {
        bodyEnd = nextBoundary;
        // Remove trailing \r\n before boundary
        if (bodyEnd >= 2 && buffer[bodyEnd - 2] == 13 && buffer[bodyEnd - 1] == 10) {
          bodyEnd -= 2;
        }
      }

      // Extract body as raw bytes (no conversion!)
      final bodyBytes = buffer.sublist(bodyStart, bodyEnd);

      yield MimeMultipart(headers, bodyBytes);

      pos = nextBoundary == -1 ? buffer.length : nextBoundary;
    }
  }

  int _indexOf(List<int> buffer, List<int> pattern, int start) {
    for (int i = start; i <= buffer.length - pattern.length; i++) {
      bool found = true;
      for (int j = 0; j < pattern.length; j++) {
        if (buffer[i + j] != pattern[j]) {
          found = false;
          break;
        }
      }
      if (found) return i;
    }
    return -1;
  }
}

class MimeMultipart extends Stream<List<int>> {
  final Map<String, String> headers;
  final List<int> _data;
  MimeMultipart(this.headers, this._data);

  @override
  StreamSubscription<List<int>> listen(
    void Function(List<int>)? onData, {
    Function? onError,
    void Function()? onDone,
    bool? cancelOnError,
  }) => Stream.value(_data).listen(onData, onError: onError, onDone: onDone, cancelOnError: cancelOnError);
}
