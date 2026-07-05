import 'settings_service.dart';

/// Pure quota logic — no IO, fully unit-testable.
class ClipboardQuota {
  static const int freeDailyLimit = 3;

  static String dateKey(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  static bool canSend({
    required bool isPremium,
    required String lastDate,
    required int count,
    required DateTime now,
  }) {
    if (isPremium) return true;
    if (lastDate != dateKey(now)) return true;
    return count < freeDailyLimit;
  }

  static int nextCount({
    required String lastDate,
    required int count,
    required DateTime now,
  }) {
    return lastDate == dateKey(now) ? count + 1 : 1;
  }
}

/// Single gateway for premium entitlement checks.
/// This round: backed by a local debug toggle in settings.
/// Later: swap internals for in_app_purchase verification.
class EntitlementService {
  EntitlementService(this._settingsService);

  final SettingsService _settingsService;

  bool get isPremium => _settingsService.settings.isPremium;

  bool canSendClipboard({DateTime? now}) {
    final s = _settingsService.settings;
    return ClipboardQuota.canSend(
      isPremium: s.isPremium,
      lastDate: s.clipboardSendDate,
      count: s.clipboardSendCount,
      now: now ?? DateTime.now(),
    );
  }

  /// Records one clipboard send against today's quota; no-op for premium users (premium has no quota).
  Future<void> recordClipboardSend({DateTime? now}) async {
    final s = _settingsService.settings;
    if (s.isPremium) return;
    final at = now ?? DateTime.now();
    await _settingsService.updateSettings(s.copyWith(
      clipboardSendCount: ClipboardQuota.nextCount(
        lastDate: s.clipboardSendDate,
        count: s.clipboardSendCount,
        now: at,
      ),
      clipboardSendDate: ClipboardQuota.dateKey(at),
    ));
  }
}
