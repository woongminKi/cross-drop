import 'device.dart';
import 'file_metadata.dart';

enum TransferStatus {
  pending,
  accepted,
  transferring,
  completed,
  rejected,
  failed,
  cancelled;

  bool get isActive =>
      this == pending || this == accepted || this == transferring;

  bool get isFinished =>
      this == completed || this == rejected || this == failed || this == cancelled;

  String get displayName {
    switch (this) {
      case pending:
        return '대기 중';
      case accepted:
        return '수락됨';
      case transferring:
        return '전송 중';
      case completed:
        return '완료';
      case rejected:
        return '거절됨';
      case failed:
        return '실패';
      case cancelled:
        return '취소됨';
    }
  }
}

class TransferSession {
  final String id;
  final Device sender;
  final Device receiver;
  final List<FileMetadata> files;
  final TransferStatus status;
  final double progress;
  final int currentFileIndex;
  final DateTime createdAt;
  final String? errorMessage;

  const TransferSession({
    required this.id,
    required this.sender,
    required this.receiver,
    required this.files,
    this.status = TransferStatus.pending,
    this.progress = 0.0,
    this.currentFileIndex = 0,
    required this.createdAt,
    this.errorMessage,
  });

  int get totalSize => files.fold(0, (sum, f) => sum + f.size);

  String get formattedTotalSize {
    final size = totalSize;
    if (size < 1024) return '$size B';
    if (size < 1024 * 1024) return '${(size / 1024).toStringAsFixed(1)} KB';
    if (size < 1024 * 1024 * 1024) {
      return '${(size / (1024 * 1024)).toStringAsFixed(1)} MB';
    }
    return '${(size / (1024 * 1024 * 1024)).toStringAsFixed(1)} GB';
  }

  FileMetadata? get currentFile =>
      currentFileIndex < files.length ? files[currentFileIndex] : null;

  TransferSession copyWith({
    String? id,
    Device? sender,
    Device? receiver,
    List<FileMetadata>? files,
    TransferStatus? status,
    double? progress,
    int? currentFileIndex,
    DateTime? createdAt,
    String? errorMessage,
  }) {
    return TransferSession(
      id: id ?? this.id,
      sender: sender ?? this.sender,
      receiver: receiver ?? this.receiver,
      files: files ?? this.files,
      status: status ?? this.status,
      progress: progress ?? this.progress,
      currentFileIndex: currentFileIndex ?? this.currentFileIndex,
      createdAt: createdAt ?? this.createdAt,
      errorMessage: errorMessage ?? this.errorMessage,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'sender': sender.toJson(),
      'receiver': receiver.toJson(),
      'files': files.map((f) => f.toJson()).toList(),
      'status': status.name,
      'progress': progress,
      'currentFileIndex': currentFileIndex,
      'createdAt': createdAt.toIso8601String(),
      'errorMessage': errorMessage,
    };
  }

  factory TransferSession.fromJson(Map<String, dynamic> json) {
    return TransferSession(
      id: json['id'] as String,
      sender: Device.fromJson(json['sender'] as Map<String, dynamic>),
      receiver: Device.fromJson(json['receiver'] as Map<String, dynamic>),
      files: (json['files'] as List)
          .map((f) => FileMetadata.fromJson(f as Map<String, dynamic>))
          .toList(),
      status: TransferStatus.values.firstWhere(
        (e) => e.name == json['status'],
        orElse: () => TransferStatus.pending,
      ),
      progress: (json['progress'] as num).toDouble(),
      currentFileIndex: json['currentFileIndex'] as int? ?? 0,
      createdAt: DateTime.parse(json['createdAt'] as String),
      errorMessage: json['errorMessage'] as String?,
    );
  }
}
