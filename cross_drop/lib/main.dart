import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'shared/theme/app_theme.dart';
import 'features/home/home_screen.dart';
import 'core/providers/providers.dart';
import 'core/services/settings_service.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Initialize settings service
  await SettingsService.instance.init();

  runApp(const ProviderScope(child: CrossDropApp()));
}

class CrossDropApp extends ConsumerStatefulWidget {
  const CrossDropApp({super.key});

  @override
  ConsumerState<CrossDropApp> createState() => _CrossDropAppState();
}

class _CrossDropAppState extends ConsumerState<CrossDropApp> {
  @override
  void initState() {
    super.initState();
    // Initialize settings provider after widget is built
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(settingsProvider.notifier).init();
    });
  }

  @override
  Widget build(BuildContext context) {
    final settings = ref.watch(settingsProvider);
    final isDarkMode = settings?.isDarkMode ?? false;

    return MaterialApp(
      title: 'CrossDrop',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: isDarkMode ? ThemeMode.dark : ThemeMode.light,
      home: const HomeScreen(),
    );
  }
}
