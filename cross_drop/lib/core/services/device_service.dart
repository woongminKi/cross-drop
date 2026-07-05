import 'dart:io';
import 'package:uuid/uuid.dart';
import '../models/device.dart';

class DeviceService {
  static const _uuid = Uuid();
  static String? _deviceId;

  static Future<Device> getCurrentDevice() async {
    _deviceId ??= _uuid.v4();

    final name = await _getDeviceName();
    final ip = await _getLocalIp();

    return Device(
      id: _deviceId!,
      name: name,
      platform: DevicePlatform.current,
      ip: ip,
      port: 53317, // CrossDrop default port
      lastSeen: DateTime.now(),
    );
  }

  static Future<String> _getDeviceName() async {
    try {
      if (Platform.isMacOS || Platform.isLinux) {
        final result = await Process.run('hostname', []);
        return (result.stdout as String).trim();
      } else if (Platform.isWindows) {
        final result = await Process.run('hostname', [], runInShell: true);
        return (result.stdout as String).trim();
      }
    } catch (_) {}

    // Fallback to platform name
    return '${DevicePlatform.current.displayName} Device';
  }

  static Future<String> _getLocalIp() async {
    try {
      final interfaces = await NetworkInterface.list(
        type: InternetAddressType.IPv4,
        includeLoopback: false,
      );

      final List<String> candidateIps = [];

      for (final interface in interfaces) {
        // Skip virtual/tunnel interfaces
        final name = interface.name.toLowerCase();
        if (name.contains('vmnet') ||
            name.contains('docker') ||
            name.contains('veth') ||
            name.contains('br-') ||
            name.startsWith('lo')) {
          continue;
        }

        for (final addr in interface.addresses) {
          if (!addr.isLoopback && addr.type == InternetAddressType.IPv4) {
            final ip = addr.address;
            final parts = ip.split('.');
            if (parts.length != 4) continue;

            final first = int.tryParse(parts[0]) ?? 0;
            final second = int.tryParse(parts[1]) ?? 0;

            // Skip link-local addresses (169.254.x.x)
            if (first == 169 && second == 254) continue;

            // Skip CGNAT addresses (100.64-127.x.x)
            if (first == 100 && second >= 64 && second <= 127) continue;

            // Prioritize iPhone hotspot range (172.20.10.x)
            if (first == 172 && second == 20) {
              return ip;
            }

            // Prioritize common private networks
            // 192.168.x.x, 10.x.x.x, 172.16-31.x.x
            if (first == 192 && second == 168) {
              candidateIps.insert(0, ip); // High priority
            } else if (first == 10) {
              candidateIps.insert(0, ip); // High priority
            } else if (first == 172 && second >= 16 && second <= 31) {
              candidateIps.insert(0, ip); // High priority
            } else {
              candidateIps.add(ip); // Lower priority
            }
          }
        }
      }

      if (candidateIps.isNotEmpty) {
        return candidateIps.first;
      }
    } catch (_) {}

    return '127.0.0.1';
  }
}
