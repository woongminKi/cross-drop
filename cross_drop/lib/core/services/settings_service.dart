import 'dart:convert';
import 'dart:io';
import 'package:path_provider/path_provider.dart';

class AppSettings {
  String deviceName;
  String savePath;
  bool autoAccept;
  bool isDarkMode;
  bool isDiscoverable;
  bool isPremium;
  bool clipboardReceiveEnabled;
  bool clipboardAutoSync;
  int clipboardSendCount;
  String clipboardSendDate;
  List<String> clipboardAllowedDeviceIds;

  AppSettings({
    required this.deviceName,
    required this.savePath,
    this.autoAccept = false,
    this.isDarkMode = false,
    this.isDiscoverable = true,
    this.isPremium = false,
    this.clipboardReceiveEnabled = false,
    this.clipboardAutoSync = false,
    this.clipboardSendCount = 0,
    this.clipboardSendDate = '',
    List<String>? clipboardAllowedDeviceIds,
  }) : clipboardAllowedDeviceIds = List<String>.from(clipboardAllowedDeviceIds ?? []);

  Map<String, dynamic> toJson() => {
        'deviceName': deviceName,
        'savePath': savePath,
        'autoAccept': autoAccept,
        'isDarkMode': isDarkMode,
        'isDiscoverable': isDiscoverable,
        'isPremium': isPremium,
        'clipboardReceiveEnabled': clipboardReceiveEnabled,
        'clipboardAutoSync': clipboardAutoSync,
        'clipboardSendCount': clipboardSendCount,
        'clipboardSendDate': clipboardSendDate,
        'clipboardAllowedDeviceIds': clipboardAllowedDeviceIds,
      };

  factory AppSettings.fromJson(Map<String, dynamic> json) {
    return AppSettings(
      deviceName: json['deviceName'] as String? ?? '',
      savePath: json['savePath'] as String? ?? '',
      autoAccept: json['autoAccept'] as bool? ?? false,
      isDarkMode: json['isDarkMode'] as bool? ?? false,
      isDiscoverable: json['isDiscoverable'] as bool? ?? true,
      isPremium: json['isPremium'] as bool? ?? false,
      clipboardReceiveEnabled: json['clipboardReceiveEnabled'] as bool? ?? false,
      clipboardAutoSync: json['clipboardAutoSync'] as bool? ?? false,
      clipboardSendCount: json['clipboardSendCount'] as int? ?? 0,
      clipboardSendDate: json['clipboardSendDate'] as String? ?? '',
      clipboardAllowedDeviceIds:
          (json['clipboardAllowedDeviceIds'] as List?)?.cast<String>() ?? [],
    );
  }

  AppSettings copyWith({
    String? deviceName,
    String? savePath,
    bool? autoAccept,
    bool? isDarkMode,
    bool? isDiscoverable,
    bool? isPremium,
    bool? clipboardReceiveEnabled,
    bool? clipboardAutoSync,
    int? clipboardSendCount,
    String? clipboardSendDate,
    List<String>? clipboardAllowedDeviceIds,
  }) {
    return AppSettings(
      deviceName: deviceName ?? this.deviceName,
      savePath: savePath ?? this.savePath,
      autoAccept: autoAccept ?? this.autoAccept,
      isDarkMode: isDarkMode ?? this.isDarkMode,
      isDiscoverable: isDiscoverable ?? this.isDiscoverable,
      isPremium: isPremium ?? this.isPremium,
      clipboardReceiveEnabled: clipboardReceiveEnabled ?? this.clipboardReceiveEnabled,
      clipboardAutoSync: clipboardAutoSync ?? this.clipboardAutoSync,
      clipboardSendCount: clipboardSendCount ?? this.clipboardSendCount,
      clipboardSendDate: clipboardSendDate ?? this.clipboardSendDate,
      clipboardAllowedDeviceIds:
          List<String>.from(clipboardAllowedDeviceIds ?? this.clipboardAllowedDeviceIds),
    );
  }
}

class SettingsService {
  static SettingsService? _instance;
  static SettingsService get instance => _instance ??= SettingsService._();

  SettingsService._();

  AppSettings? _settings;
  File? _settingsFile;

  Future<void> init() async {
    final appDir = await getApplicationSupportDirectory();
    _settingsFile = File('${appDir.path}/crossdrop_settings.json');

    if (await _settingsFile!.exists()) {
      try {
        final content = await _settingsFile!.readAsString();
        final json = jsonDecode(content) as Map<String, dynamic>;
        _settings = AppSettings.fromJson(json);

        // Migrate Android save path to public Downloads folder
        if (Platform.isAndroid && _settings!.savePath.contains('/Android/data/')) {
          final newPath = await _getDefaultDownloadPath();
          _settings = _settings!.copyWith(savePath: newPath);
          await _saveSettings();
        }
      } catch (e) {
        _settings = await _createDefaultSettings();
      }
    } else {
      _settings = await _createDefaultSettings();
    }
  }

  Future<AppSettings> _createDefaultSettings() async {
    final downloadDir = await _getDefaultDownloadPath();
    final deviceName = await _getDefaultDeviceName();

    return AppSettings(
      deviceName: deviceName,
      savePath: downloadDir,
      autoAccept: false,
      isDarkMode: false,
      isDiscoverable: true,
    );
  }

  Future<String> _getDefaultDownloadPath() async {
    try {
      if (Platform.isAndroid) {
        // On Android, use public Downloads folder
        final publicDownloads = Directory('/storage/emulated/0/Download');
        if (await publicDownloads.exists()) {
          return '/storage/emulated/0/Download/CrossDrop';
        }
        // Fallback to app's external storage
        final extDir = await getExternalStorageDirectory();
        if (extDir != null) {
          return '${extDir.path}/CrossDrop';
        }
      } else {
        final downloadDir = await getDownloadsDirectory();
        if (downloadDir != null) {
          return '${downloadDir.path}/CrossDrop';
        }
      }
    } catch (_) {}

    final appDocDir = await getApplicationDocumentsDirectory();
    return '${appDocDir.path}/CrossDrop';
  }

  Future<String> _getDefaultDeviceName() async {
    try {
      if (Platform.isMacOS || Platform.isLinux) {
        final result = await Process.run('hostname', []);
        return (result.stdout as String).trim();
      } else if (Platform.isWindows) {
        final result = await Process.run('hostname', [], runInShell: true);
        return (result.stdout as String).trim();
      }
    } catch (_) {}
    return 'CrossDrop Device';
  }

  AppSettings get settings {
    if (_settings == null) {
      throw StateError('SettingsService not initialized. Call init() first.');
    }
    return _settings!;
  }

  Future<void> updateSettings(AppSettings newSettings) async {
    _settings = newSettings;
    await _saveSettings();
  }

  Future<void> setDeviceName(String name) async {
    _settings = _settings!.copyWith(deviceName: name);
    await _saveSettings();
  }

  Future<void> setSavePath(String path) async {
    _settings = _settings!.copyWith(savePath: path);
    await _saveSettings();
  }

  Future<void> setAutoAccept(bool value) async {
    _settings = _settings!.copyWith(
      autoAccept: value,
      isDiscoverable: value, // Auto-accept ON means discoverable
    );
    await _saveSettings();
  }

  Future<void> setDarkMode(bool value) async {
    _settings = _settings!.copyWith(isDarkMode: value);
    await _saveSettings();
  }

  Future<void> setDiscoverable(bool value) async {
    _settings = _settings!.copyWith(isDiscoverable: value);
    await _saveSettings();
  }

  Future<void> _saveSettings() async {
    if (_settingsFile == null || _settings == null) return;

    final dir = _settingsFile!.parent;
    if (!await dir.exists()) {
      await dir.create(recursive: true);
    }

    await _settingsFile!.writeAsString(jsonEncode(_settings!.toJson()));
  }
}
