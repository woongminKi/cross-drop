import 'package:flutter_test/flutter_test.dart';
import 'package:cross_drop/core/services/clipboard_sync_service.dart';

void main() {
  group('ClipboardLoopGuard', () {
    test('propagates new text', () {
      final guard = ClipboardLoopGuard();
      expect(guard.shouldPropagate('hello'), true);
    });

    test('does not propagate text just received from remote', () {
      final guard = ClipboardLoopGuard();
      guard.markExternal('from remote');
      expect(guard.shouldPropagate('from remote'), false);
    });

    test('propagates different text after remote text', () {
      final guard = ClipboardLoopGuard();
      guard.markExternal('from remote');
      expect(guard.shouldPropagate('typed locally'), true);
    });

    test('never propagates empty text', () {
      final guard = ClipboardLoopGuard();
      expect(guard.shouldPropagate(''), false);
    });
  });
}
