import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:cross_drop/main.dart';

void main() {
  testWidgets('CrossDrop app smoke test', (WidgetTester tester) async {
    // Build our app and trigger a frame.
    await tester.pumpWidget(const ProviderScope(child: CrossDropApp()));

    // Verify that the app title is present
    expect(find.text('CrossDrop'), findsOneWidget);

    // Verify that the main sections are present
    expect(find.text('내 기기'), findsOneWidget);
    expect(find.text('주변 기기'), findsOneWidget);
  });
}
