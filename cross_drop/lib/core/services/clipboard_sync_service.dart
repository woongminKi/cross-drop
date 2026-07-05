import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:clipboard_watcher/clipboard_watcher.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import '../models/device.dart';
import 'device_service.dart';
import 'entitlement_service.dart';
import 'settings_service.dart';

enum ClipboardSendResult { sent, rejected, quotaExceeded, failed }

/// Prevents infinite sync loops: text we just applied from a remote device
/// (or just broadcast ourselves) must not be re-broadcast when the local
/// clipboard-change event fires for it.
class ClipboardLoopGuard {
  // Known v1 trade-off: we only remember the last external text, so
  // intentionally re-copying the exact same text right after receiving it
  // won't propagate. Acceptable for v1; revisit if users report it.
  String? _lastExternalText;

  void markExternal(String text) {
    _lastExternalText = text;
  }

  bool shouldPropagate(String text) {
    if (text.isEmpty) return false;
    return text != _lastExternalText;
  }
}

class ClipboardHistoryEntry {
  final String text;
  final String deviceName;
  final DateTime timestamp;

  ClipboardHistoryEntry({
    required this.text,
    required this.deviceName,
    required this.timestamp,
  });

  Map<String, dynamic> toJson() => {
        'text': text,
        'deviceName': deviceName,
        'timestamp': timestamp.millisecondsSinceEpoch,
      };

  factory ClipboardHistoryEntry.fromJson(Map<String, dynamic> json) {
    return ClipboardHistoryEntry(
      text: json['text'] as String? ?? '',
      deviceName: json['deviceName'] as String? ?? '',
      timestamp:
          DateTime.fromMillisecondsSinceEpoch(json['timestamp'] as int? ?? 0),
    );
  }
}

/// Asks the UI layer to confirm a clipboard receive from an unknown device.
typedef ClipboardReceivePrompt = Future<bool> Function(Device sender, String text);

class ClipboardSyncService with ClipboardListener {
  ClipboardSyncService({required this.entitlementService});

  final EntitlementService entitlementService;
  final loopGuard = ClipboardLoopGuard();

  ClipboardReceivePrompt? onReceivePrompt;
  List<Device> Function()? onlineDevices;

  static const int _maxHistory = 20;
  final _history = <ClipboardHistoryEntry>[];
  final _historyController =
      StreamController<List<ClipboardHistoryEntry>>.broadcast();

  bool _watching = false;
  bool _broadcasting = false;

  List<ClipboardHistoryEntry> get history => List.unmodifiable(_history);
  Stream<List<ClipboardHistoryEntry>> get historyStream =>
      _historyController.stream;

  static bool get supportsAutoSync =>
      Platform.isWindows || Platform.isMacOS || Platform.isLinux;

  // ---- Receiving ----

  /// Wired to TransferServer.onClipboardReceived.
  Future<bool> handleIncoming(Device sender, String text) async {
    final settings = SettingsService.instance.settings;
    if (!settings.clipboardReceiveEnabled) return false;

    var allowed = settings.clipboardAllowedDeviceIds.contains(sender.id);
    if (!allowed) {
      allowed = await onReceivePrompt?.call(sender, text) ?? false;
    }
    if (!allowed) return false;

    loopGuard.markExternal(text);
    await Clipboard.setData(ClipboardData(text: text));
    await _addHistory(ClipboardHistoryEntry(
      text: text,
      deviceName: sender.name,
      timestamp: DateTime.now(),
    ));
    return true;
  }

  // ---- Sending ----

  Future<ClipboardSendResult> sendTo(Device device, String text) async {
    if (!entitlementService.canSendClipboard()) {
      return ClipboardSendResult.quotaExceeded;
    }

    final currentDevice = await DeviceService.getCurrentDevice();
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 3);
    try {
      final request = await client.postUrl(
        Uri.parse('http://${device.ip}:53318/clipboard'),
      );
      request.headers.contentType = ContentType.json;
      request.write(jsonEncode({
        'sender': currentDevice.toJson(),
        'text': text,
        'timestamp': DateTime.now().millisecondsSinceEpoch,
      }));

      final response = await request.close();
      await response.drain<void>();

      if (response.statusCode == HttpStatus.ok) {
        await entitlementService.recordClipboardSend();
        return ClipboardSendResult.sent;
      }
      if (response.statusCode == HttpStatus.forbidden) {
        return ClipboardSendResult.rejected;
      }
      return ClipboardSendResult.failed;
    } catch (_) {
      return ClipboardSendResult.failed;
    } finally {
      client.close(force: true);
    }
  }

  // ---- Auto sync (premium, desktop only) ----

  /// (Re)evaluates whether the clipboard watcher should run.
  /// Call on startup and whenever settings change.
  void syncWatchState() {
    final settings = SettingsService.instance.settings;
    final shouldWatch = supportsAutoSync &&
        entitlementService.isPremium &&
        settings.clipboardAutoSync;
    if (shouldWatch && !_watching) {
      _watching = true;
      // Seed the guard with current clipboard content so enabling auto-sync
      // never broadcasts text copied before the toggle (privacy).
      Clipboard.getData(Clipboard.kTextPlain).then((data) {
        final current = data?.text ?? '';
        if (current.isNotEmpty) loopGuard.markExternal(current);
        clipboardWatcher.addListener(this);
        clipboardWatcher.start();
      });
    } else if (!shouldWatch && _watching) {
      _stopWatching();
    }
  }

  void _stopWatching() {
    _watching = false;
    clipboardWatcher.removeListener(this);
    clipboardWatcher.stop();
  }

  @override
  void onClipboardChanged() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final text = data?.text ?? '';
    if (!loopGuard.shouldPropagate(text)) return;
    if (_broadcasting) return;
    _broadcasting = true;
    // Mark before sending so repeated change events for the same text
    // don't trigger duplicate broadcasts.
    loopGuard.markExternal(text);

    try {
      final devices = onlineDevices?.call() ?? const <Device>[];
      for (final device in devices) {
        final result = await sendTo(device, text);
        if (result == ClipboardSendResult.quotaExceeded) break;
      }
    } finally {
      _broadcasting = false;
    }
  }

  // ---- History persistence ----

  Future<void> loadHistory() async {
    try {
      final file = await _historyFile();
      if (!await file.exists()) return;
      final list = jsonDecode(await file.readAsString()) as List;
      _history
        ..clear()
        ..addAll(list.map(
            (e) => ClipboardHistoryEntry.fromJson(e as Map<String, dynamic>)));
      _historyController.add(history);
    } catch (e) {
      debugPrint('ClipboardSyncService: history load failed: $e');
    }
  }

  Future<void> _addHistory(ClipboardHistoryEntry entry) async {
    _history.insert(0, entry);
    if (_history.length > _maxHistory) {
      _history.removeRange(_maxHistory, _history.length);
    }
    if (!_historyController.isClosed) {
      _historyController.add(history);
    }
    try {
      final file = await _historyFile();
      await file.writeAsString(
          jsonEncode(_history.map((e) => e.toJson()).toList()));
    } catch (e) {
      debugPrint('ClipboardSyncService: history save failed: $e');
    }
  }

  Future<File> _historyFile() async {
    final dir = await getApplicationSupportDirectory();
    return File('${dir.path}/crossdrop_clipboard_history.json');
  }

  void dispose() {
    if (_watching) _stopWatching();
    _historyController.close();
  }
}
