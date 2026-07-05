import 'package:flutter_test/flutter_test.dart';
import 'package:cross_drop/core/services/entitlement_service.dart';

void main() {
  final noon = DateTime(2026, 7, 5, 12);

  group('ClipboardQuota.canSend', () {
    test('premium always allowed', () {
      expect(
        ClipboardQuota.canSend(
            isPremium: true, lastDate: ClipboardQuota.dateKey(noon), count: 999, now: noon),
        true,
      );
    });

    test('free user under limit allowed', () {
      expect(
        ClipboardQuota.canSend(
            isPremium: false, lastDate: ClipboardQuota.dateKey(noon), count: 2, now: noon),
        true,
      );
    });

    test('free user at limit blocked', () {
      expect(
        ClipboardQuota.canSend(
            isPremium: false, lastDate: ClipboardQuota.dateKey(noon), count: 3, now: noon),
        false,
      );
    });

    test('count resets on a new day', () {
      final yesterdayKey = ClipboardQuota.dateKey(DateTime(2026, 7, 4));
      expect(
        ClipboardQuota.canSend(isPremium: false, lastDate: yesterdayKey, count: 3, now: noon),
        true,
      );
    });

    test('empty lastDate treated as fresh day', () {
      expect(ClipboardQuota.canSend(isPremium: false, lastDate: '', count: 3, now: noon), true);
    });
  });

  group('ClipboardQuota.nextCount', () {
    test('increments within same day', () {
      expect(ClipboardQuota.nextCount(lastDate: ClipboardQuota.dateKey(noon), count: 1, now: noon), 2);
    });

    test('resets to 1 on new day', () {
      final yesterdayKey = ClipboardQuota.dateKey(DateTime(2026, 7, 4));
      expect(ClipboardQuota.nextCount(lastDate: yesterdayKey, count: 3, now: noon), 1);
    });
  });
}
