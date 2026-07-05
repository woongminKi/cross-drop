class FileMetadata {
  final String id;
  final String name;
  final int size;
  final String mimeType;
  final String? path;
  final String? checksum;

  const FileMetadata({
    required this.id,
    required this.name,
    required this.size,
    required this.mimeType,
    this.path,
    this.checksum,
  });

  String get formattedSize {
    if (size < 1024) return '$size B';
    if (size < 1024 * 1024) return '${(size / 1024).toStringAsFixed(1)} KB';
    if (size < 1024 * 1024 * 1024) {
      return '${(size / (1024 * 1024)).toStringAsFixed(1)} MB';
    }
    return '${(size / (1024 * 1024 * 1024)).toStringAsFixed(1)} GB';
  }

  String get icon {
    if (mimeType.startsWith('image/')) return '📷';
    if (mimeType.startsWith('video/')) return '🎬';
    if (mimeType.startsWith('audio/')) return '🎵';
    if (mimeType.contains('pdf')) return '📄';
    if (mimeType.contains('zip') || mimeType.contains('archive')) return '📦';
    if (mimeType.contains('text')) return '📝';
    return '📁';
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'size': size,
      'mimeType': mimeType,
      'path': path,
      'checksum': checksum,
    };
  }

  factory FileMetadata.fromJson(Map<String, dynamic> json) {
    return FileMetadata(
      id: json['id'] as String,
      name: json['name'] as String,
      size: json['size'] as int,
      mimeType: json['mimeType'] as String,
      path: json['path'] as String?,
      checksum: json['checksum'] as String?,
    );
  }

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is FileMetadata && other.id == id;
  }

  @override
  int get hashCode => id.hashCode;
}
