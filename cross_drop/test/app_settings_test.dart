import 'package:flutter_test/flutter_test.dart';
import 'package:cross_drop/core/services/settings_service.dart';

void main() {
  group('AppSettings clipboard/premium fields', () {
    test('defaults are safe (opt-in off, not premium)', () {
      final s = AppSettings(deviceName: 'test', savePath: '/tmp');
      expect(s.isPremium, false);
      expect(s.clipboardReceiveEnabled, false);
      expect(s.clipboardAutoSync, false);
      expect(s.clipboardSendCount, 0);
      expect(s.clipboardSendDate, '');
      expect(s.clipboardAllowedDeviceIds, isEmpty);
    });

    test('json roundtrip preserves clipboard fields', () {
      final s = AppSettings(
        deviceName: 'test',
        savePath: '/tmp',
        isPremium: true,
        clipboardReceiveEnabled: true,
        clipboardAutoSync: true,
        clipboardSendCount: 2,
        clipboardSendDate: '2026-07-05',
        clipboardAllowedDeviceIds: ['dev-1', 'dev-2'],
      );
      final restored = AppSettings.fromJson(s.toJson());
      expect(restored.isPremium, true);
      expect(restored.clipboardReceiveEnabled, true);
      expect(restored.clipboardAutoSync, true);
      expect(restored.clipboardSendCount, 2);
      expect(restored.clipboardSendDate, '2026-07-05');
      expect(restored.clipboardAllowedDeviceIds, ['dev-1', 'dev-2']);
    });

    test('fromJson tolerates missing fields (old settings file)', () {
      final restored = AppSettings.fromJson({'deviceName': 'x', 'savePath': '/y'});
      expect(restored.isPremium, false);
      expect(restored.clipboardAllowedDeviceIds, isEmpty);
    });

    test('copyWith updates only given clipboard fields', () {
      final s = AppSettings(deviceName: 'test', savePath: '/tmp');
      final updated = s.copyWith(clipboardSendCount: 3, clipboardSendDate: '2026-07-05');
      expect(updated.clipboardSendCount, 3);
      expect(updated.clipboardSendDate, '2026-07-05');
      expect(updated.deviceName, 'test');
      expect(updated.isPremium, false);
    });
  });
}
