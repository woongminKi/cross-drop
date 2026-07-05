import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/device.dart';
import '../models/transfer_session.dart';
import '../network/discovery_service.dart';
import '../network/transfer_server.dart';
import '../network/web_server.dart';
import '../services/clipboard_sync_service.dart';
import '../services/device_service.dart';
import '../services/entitlement_service.dart';
import '../services/file_transfer_service.dart';
import '../services/file_sharing_service.dart';
import '../services/settings_service.dart';

// Settings Provider
final settingsProvider = StateNotifierProvider<SettingsNotifier, AppSettings?>((ref) {
  return SettingsNotifier();
});

class SettingsNotifier extends StateNotifier<AppSettings?> {
  SettingsNotifier() : super(null);

  Future<void> init() async {
    await SettingsService.instance.init();
    state = SettingsService.instance.settings;
  }

  Future<void> setDeviceName(String name) async {
    await SettingsService.instance.setDeviceName(name);
    state = SettingsService.instance.settings;
  }

  Future<void> setSavePath(String path) async {
    await SettingsService.instance.setSavePath(path);
    state = SettingsService.instance.settings;
  }

  Future<void> setAutoAccept(bool value) async {
    await SettingsService.instance.setAutoAccept(value);
    state = SettingsService.instance.settings;
  }

  Future<void> setDarkMode(bool value) async {
    await SettingsService.instance.setDarkMode(value);
    state = SettingsService.instance.settings;
  }

  Future<void> setPremium(bool value) async {
    await SettingsService.instance
        .updateSettings(SettingsService.instance.settings.copyWith(isPremium: value));
    state = SettingsService.instance.settings;
  }

  Future<void> setClipboardReceiveEnabled(bool value) async {
    await SettingsService.instance.updateSettings(
        SettingsService.instance.settings.copyWith(clipboardReceiveEnabled: value));
    state = SettingsService.instance.settings;
  }

  Future<void> setClipboardAutoSync(bool value) async {
    await SettingsService.instance.updateSettings(
        SettingsService.instance.settings.copyWith(clipboardAutoSync: value));
    state = SettingsService.instance.settings;
  }

  Future<void> addClipboardAllowedDevice(String deviceId) async {
    final current = SettingsService.instance.settings;
    if (current.clipboardAllowedDeviceIds.contains(deviceId)) return;
    await SettingsService.instance.updateSettings(current.copyWith(
        clipboardAllowedDeviceIds: [...current.clipboardAllowedDeviceIds, deviceId]));
    state = SettingsService.instance.settings;
  }
}

// Discovery Service Provider
final discoveryServiceProvider = Provider<DiscoveryService>((ref) {
  final service = DiscoveryService();
  ref.onDispose(() => service.dispose());
  return service;
});

// Transfer Server Provider
final transferServerProvider = Provider<TransferServer>((ref) {
  final server = TransferServer();
  ref.onDispose(() => server.stop());
  return server;
});

// Web Server Provider (for QR-based browser file transfer)
final webServerProvider = Provider<WebServer>((ref) {
  final server = WebServer();
  ref.onDispose(() => server.stop());
  return server;
});

// File Sharing Service Provider
final fileSharingServiceProvider = Provider<FileSharingService>((ref) {
  return FileSharingService.instance;
});

// Shared Files Stream Provider
final sharedFilesProvider = StreamProvider<List<SharedFile>>((ref) {
  return FileSharingService.instance.sharedFilesStream;
});

// File Transfer Service Provider
final fileTransferServiceProvider = Provider<FileTransferService>((ref) {
  final service = FileTransferService();
  ref.onDispose(() => service.dispose());
  return service;
});

// Current Device Provider - now uses settings for custom name
final currentDeviceProvider = FutureProvider<Device>((ref) async {
  final settings = ref.watch(settingsProvider);
  final device = await DeviceService.getCurrentDevice();

  if (settings != null && settings.deviceName.isNotEmpty) {
    return device.copyWith(name: settings.deviceName);
  }
  return device;
});

// Discovered Devices Provider
final discoveredDevicesProvider = StreamProvider<List<Device>>((ref) {
  final discoveryService = ref.watch(discoveryServiceProvider);
  return discoveryService.devicesStream;
});

// Active Transfer Sessions Provider
final activeTransfersProvider = StreamProvider<TransferSession>((ref) {
  final transferService = ref.watch(fileTransferServiceProvider);
  return transferService.transferStream;
});

// Selected Device Provider
final selectedDeviceProvider = StateProvider<Device?>((ref) => null);

// Theme Mode Provider - now reads from settings
final themeModeProvider = StateProvider<bool>((ref) {
  final settings = ref.watch(settingsProvider);
  return settings?.isDarkMode ?? false;
});

// Auto Accept Provider
final autoAcceptProvider = Provider<bool>((ref) {
  final settings = ref.watch(settingsProvider);
  return settings?.autoAccept ?? false;
});

// Save Path Provider
final savePathProvider = Provider<String>((ref) {
  final settings = ref.watch(settingsProvider);
  return settings?.savePath ?? '~/Downloads/CrossDrop';
});

// Entitlement (premium gate) Provider
final entitlementServiceProvider = Provider<EntitlementService>((ref) {
  return EntitlementService(SettingsService.instance);
});

// Clipboard Sync Service Provider
final clipboardSyncServiceProvider = Provider<ClipboardSyncService>((ref) {
  final service =
      ClipboardSyncService(entitlementService: ref.watch(entitlementServiceProvider));
  ref.onDispose(() => service.dispose());
  return service;
});
