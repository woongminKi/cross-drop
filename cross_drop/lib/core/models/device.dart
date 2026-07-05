import 'dart:io';

enum DevicePlatform {
  ios,
  android,
  windows,
  macos,
  linux,
  web,
  unknown;

  static DevicePlatform get current {
    if (Platform.isIOS) return ios;
    if (Platform.isAndroid) return android;
    if (Platform.isWindows) return windows;
    if (Platform.isMacOS) return macos;
    if (Platform.isLinux) return linux;
    return unknown;
  }

  String get displayName {
    switch (this) {
      case ios:
        return 'iOS';
      case android:
        return 'Android';
      case windows:
        return 'Windows';
      case macos:
        return 'macOS';
      case linux:
        return 'Linux';
      case web:
        return 'Web';
      case unknown:
        return 'Unknown';
    }
  }

  String get icon {
    switch (this) {
      case ios:
        return '📱';
      case android:
        return '📱';
      case windows:
        return '🖥️';
      case macos:
        return '💻';
      case linux:
        return '🐧';
      case web:
        return '🌐';
      case unknown:
        return '❓';
    }
  }
}

class Device {
  final String id;
  final String name;
  final DevicePlatform platform;
  final String ip;
  final int port;
  final DateTime lastSeen;

  const Device({
    required this.id,
    required this.name,
    required this.platform,
    required this.ip,
    required this.port,
    required this.lastSeen,
  });

  Device copyWith({
    String? id,
    String? name,
    DevicePlatform? platform,
    String? ip,
    int? port,
    DateTime? lastSeen,
  }) {
    return Device(
      id: id ?? this.id,
      name: name ?? this.name,
      platform: platform ?? this.platform,
      ip: ip ?? this.ip,
      port: port ?? this.port,
      lastSeen: lastSeen ?? this.lastSeen,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'platform': platform.name,
      'ip': ip,
      'port': port,
      'lastSeen': lastSeen.toIso8601String(),
    };
  }

  factory Device.fromJson(Map<String, dynamic> json) {
    return Device(
      id: json['id'] as String,
      name: json['name'] as String,
      platform: DevicePlatform.values.firstWhere(
        (e) => e.name == json['platform'],
        orElse: () => DevicePlatform.unknown,
      ),
      ip: json['ip'] as String,
      port: json['port'] as int,
      lastSeen: DateTime.parse(json['lastSeen'] as String),
    );
  }

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    return other is Device && other.id == id;
  }

  @override
  int get hashCode => id.hashCode;

  @override
  String toString() {
    return 'Device(id: $id, name: $name, platform: $platform, ip: $ip:$port)';
  }
}
