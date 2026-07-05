import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import '../models/device.dart';
import '../services/device_service.dart';
import '../services/settings_service.dart';

final _httpClient = HttpClient()..connectionTimeout = const Duration(seconds: 2);

/// UDP Broadcast-based device discovery service
class DiscoveryService {
  static const int _udpPort = 53317;
  static const int _tcpPort = 53318;

  final _discoveredDevices = <String, Device>{};
  final _devicesController = StreamController<List<Device>>.broadcast();

  RawDatagramSocket? _udpSocket;
  Timer? _broadcastTimer;
  Timer? _cleanupTimer;
  Device? _currentDevice;
  bool _isRunning = false;

  Stream<List<Device>> get devicesStream => _devicesController.stream;
  List<Device> get devices => _discoveredDevices.values.toList();
  bool get isRunning => _isRunning;

  Future<void> start() async {
    if (_isRunning) return;

    _currentDevice = await DeviceService.getCurrentDevice();

    // Start UDP listener for receiving announcements
    await _startUdpListener();

    // Start periodic broadcasting
    _startBroadcasting();

    // Start periodic cleanup of stale devices
    _startCleanupTimer();

    _isRunning = true;

    // Emit initial empty list
    _devicesController.add(devices);
  }

  Future<void> _startUdpListener() async {
    try {
      _udpSocket = await RawDatagramSocket.bind(
        InternetAddress.anyIPv4,
        _udpPort,
        reuseAddress: true,
        // reusePort is not supported on Windows and throws SocketException
        reusePort: !Platform.isWindows,
      );

      // Enable broadcast
      _udpSocket!.broadcastEnabled = true;

      _udpSocket!.listen((event) {
        if (event == RawSocketEvent.read) {
          final datagram = _udpSocket!.receive();
          if (datagram != null) {
            _handleDatagram(datagram);
          }
        }
      });
    } catch (e) {
      // Port might be in use, try alternative port
      try {
        _udpSocket = await RawDatagramSocket.bind(
          InternetAddress.anyIPv4,
          _udpPort + 1,
          reuseAddress: true,
          reusePort: !Platform.isWindows,
        );
        _udpSocket!.broadcastEnabled = true;
        _udpSocket!.listen((event) {
          if (event == RawSocketEvent.read) {
            final datagram = _udpSocket!.receive();
            if (datagram != null) {
              _handleDatagram(datagram);
            }
          }
        });
      } catch (e2) {
        // Both ports unavailable — discovery cannot receive announcements.
        debugPrint('DiscoveryService: UDP bind failed on $_udpPort and ${_udpPort + 1}: $e2');
      }
    }
  }

  void _handleDatagram(Datagram datagram) {
    try {
      final message = utf8.decode(datagram.data);
      final json = jsonDecode(message) as Map<String, dynamic>;

      if (json['type'] == 'announce' || json['type'] == 'discover_response') {
        final deviceJson = json['device'] as Map<String, dynamic>;
        final device = Device.fromJson(deviceJson);

        // Don't add ourselves
        if (device.id != _currentDevice?.id) {
          _addDevice(device.copyWith(
            ip: datagram.address.address,
            lastSeen: DateTime.now(),
          ));
        }
      } else if (json['type'] == 'discover') {
        // Someone is looking for devices, respond if we're discoverable
        _respondToDiscovery(datagram.address);
      }
    } catch (_) {}
  }

  void _startBroadcasting() {
    // Broadcast immediately
    _broadcastPresence();

    // Then broadcast every 2 seconds
    _broadcastTimer = Timer.periodic(
      const Duration(seconds: 2),
      (_) => _broadcastPresence(),
    );
  }

  Future<void> _broadcastPresence() async {
    if (_currentDevice == null || _udpSocket == null) return;

    // Check if discoverable
    try {
      final settings = SettingsService.instance.settings;
      if (!settings.autoAccept) {
        // If auto-accept is off, don't broadcast presence
        return;
      }
    } catch (_) {
      // Settings not initialized yet, continue with broadcast
    }

    final message = jsonEncode({
      'type': 'announce',
      'device': _currentDevice!.toJson(),
    });

    final data = utf8.encode(message);

    // Send to broadcast address
    try {
      final broadcastAddress = _getBroadcastAddress(_currentDevice!.ip);
      _udpSocket!.send(data, InternetAddress(broadcastAddress), _udpPort);
    } catch (_) {}

    // Also send discovery request to find other devices
    final discoverMessage = jsonEncode({
      'type': 'discover',
      'device': _currentDevice!.toJson(),
    });

    try {
      final broadcastAddress = _getBroadcastAddress(_currentDevice!.ip);
      _udpSocket!.send(
        utf8.encode(discoverMessage),
        InternetAddress(broadcastAddress),
        _udpPort,
      );
    } catch (_) {}

    // Also try direct subnet scan for iPhone hotspot
    await _scanSubnet();

    // Also try HTTP-based discovery as fallback
    await _httpDiscovery();

    // Refresh info for already discovered devices
    await _refreshDiscoveredDevices();
  }

  /// Refresh device info for already discovered devices via HTTP
  Future<void> _refreshDiscoveredDevices() async {
    for (final device in _discoveredDevices.values.toList()) {
      _tryHttpDiscovery(device.ip);
    }
  }

  /// HTTP-based discovery for when UDP doesn't work (e.g., iPhone hotspot)
  Future<void> _httpDiscovery() async {
    if (_currentDevice == null) return;

    final ip = _currentDevice!.ip;
    final parts = ip.split('.');
    if (parts.length != 4) return;

    final first = int.tryParse(parts[0]) ?? 0;
    final second = int.tryParse(parts[1]) ?? 0;
    final third = int.tryParse(parts[2]) ?? 0;

    // For iPhone hotspot (172.20.10.x/28), scan .1 to .14
    if (first == 172 && second == 20 && third == 10) {
      for (int i = 1; i <= 14; i++) {
        final targetIp = '172.20.10.$i';
        if (targetIp != ip) {
          _tryHttpDiscovery(targetIp);
        }
      }
    }
  }

  Future<void> _tryHttpDiscovery(String targetIp) async {
    try {
      final request = await _httpClient.getUrl(
        Uri.parse('http://$targetIp:53318/device/info'),
      );
      final response = await request.close();

      if (response.statusCode == 200) {
        final body = await response.transform(utf8.decoder).join();
        final json = jsonDecode(body) as Map<String, dynamic>;

        if (json['type'] == 'device_info' && json['device'] != null) {
          final deviceJson = json['device'] as Map<String, dynamic>;
          final device = Device.fromJson(deviceJson);

          // Don't add ourselves
          if (device.id != _currentDevice?.id) {
            _addDevice(device.copyWith(
              ip: targetIp,
              lastSeen: DateTime.now(),
            ));
          }
        }
      }
    } catch (_) {
      // Ignore - device not available at this IP
    }
  }

  Future<void> _respondToDiscovery(InternetAddress requesterAddress) async {
    if (_currentDevice == null || _udpSocket == null) return;

    // Check if discoverable
    try {
      final settings = SettingsService.instance.settings;
      if (!settings.autoAccept) {
        return;
      }
    } catch (_) {}

    final message = jsonEncode({
      'type': 'discover_response',
      'device': _currentDevice!.toJson(),
    });

    try {
      _udpSocket!.send(utf8.encode(message), requesterAddress, _udpPort);
    } catch (_) {}
  }

  String _getBroadcastAddress(String ip) {
    final parts = ip.split('.');
    if (parts.length == 4) {
      final first = int.tryParse(parts[0]) ?? 0;
      final second = int.tryParse(parts[1]) ?? 0;
      final third = int.tryParse(parts[2]) ?? 0;

      // iPhone hotspot uses 172.20.10.x with /28 subnet
      // Broadcast address is 172.20.10.15, not 172.20.10.255
      if (first == 172 && second == 20 && third == 10) {
        return '172.20.10.15';
      }

      // Default /24 subnet broadcast
      return '${parts[0]}.${parts[1]}.${parts[2]}.255';
    }
    return '255.255.255.255';
  }

  /// Scan subnet directly for iPhone hotspot compatibility
  Future<void> _scanSubnet() async {
    if (_currentDevice == null || _udpSocket == null) return;

    final ip = _currentDevice!.ip;
    final parts = ip.split('.');
    if (parts.length != 4) return;

    final first = int.tryParse(parts[0]) ?? 0;
    final second = int.tryParse(parts[1]) ?? 0;
    final third = int.tryParse(parts[2]) ?? 0;

    final discoverMessage = jsonEncode({
      'type': 'discover',
      'device': _currentDevice!.toJson(),
    });
    final data = utf8.encode(discoverMessage);

    // For iPhone hotspot (172.20.10.x/28), scan .1 to .14
    if (first == 172 && second == 20 && third == 10) {
      for (int i = 1; i <= 14; i++) {
        final targetIp = '172.20.10.$i';
        if (targetIp != ip) {
          try {
            _udpSocket!.send(data, InternetAddress(targetIp), _udpPort);
          } catch (_) {}
        }
      }
    }
  }

  void _startCleanupTimer() {
    _cleanupTimer = Timer.periodic(
      const Duration(seconds: 10),
      (_) => _removeStaleDevices(),
    );
  }

  void _addDevice(Device device) {
    final existingDevice = _discoveredDevices[device.id];
    final isNew = existingDevice == null;
    final isNewer = existingDevice != null && device.lastSeen.isAfter(existingDevice.lastSeen);
    final hasNameChanged = existingDevice != null && existingDevice.name != device.name;

    if (isNew || isNewer || hasNameChanged) {
      _discoveredDevices[device.id] = device;
      if (!_devicesController.isClosed) {
        _devicesController.add(devices);
      }
    }
  }

  void _removeStaleDevices() {
    final now = DateTime.now();
    final staleIds = <String>[];

    for (final entry in _discoveredDevices.entries) {
      if (now.difference(entry.value.lastSeen).inSeconds > 15) {
        staleIds.add(entry.key);
      }
    }

    if (staleIds.isNotEmpty) {
      for (final id in staleIds) {
        _discoveredDevices.remove(id);
      }
      if (!_devicesController.isClosed) {
        _devicesController.add(devices);
      }
    }
  }

  void updateCurrentDevice(Device device) {
    _currentDevice = device;
  }

  Future<void> stop() async {
    _isRunning = false;
    _broadcastTimer?.cancel();
    _cleanupTimer?.cancel();
    _udpSocket?.close();
    _discoveredDevices.clear();
  }

  void dispose() {
    stop();
    _devicesController.close();
  }
}
