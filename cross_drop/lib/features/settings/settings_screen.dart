import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:file_picker/file_picker.dart';
import '../../core/providers/providers.dart';
import '../../shared/theme/app_theme.dart';
import '../clipboard/clipboard_history_screen.dart';

class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  int _versionTapCount = 0;
  DateTime? _lastVersionTap;

  @override
  Widget build(BuildContext context) {
    final currentDevice = ref.watch(currentDeviceProvider);
    final settings = ref.watch(settingsProvider);
    final isDarkMode = settings?.isDarkMode ?? false;
    final autoAccept = settings?.autoAccept ?? false;
    final savePath = settings?.savePath ?? '~/Downloads/CrossDrop';
    final clipboardReceive = settings?.clipboardReceiveEnabled ?? false;
    final clipboardAutoSync = settings?.clipboardAutoSync ?? false;
    final isPremium = settings?.isPremium ?? false;

    return Scaffold(
      appBar: AppBar(
        title: const Text('설정'),
      ),
      body: settings == null
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              children: [
                // Device Section
                const _SectionHeader(title: '내 기기'),
                currentDevice.when(
                  data: (device) => ListTile(
                    leading: Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: AppColors.primary100,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Center(
                        child: Text(
                          device.platform.icon,
                          style: const TextStyle(fontSize: 24),
                        ),
                      ),
                    ),
                    title: Text(device.name),
                    subtitle:
                        Text('${device.platform.displayName} • ${device.ip}'),
                    trailing: const Icon(Icons.edit),
                    onTap: () => _showEditDeviceNameDialog(device.name),
                  ),
                  loading: () => const ListTile(
                    title: Text('로딩 중...'),
                  ),
                  error: (e, _) => ListTile(
                    title: Text('오류: $e'),
                  ),
                ),

                const Divider(height: 32),

                // Appearance Section
                const _SectionHeader(title: '외관'),
                SwitchListTile(
                  secondary: const Icon(Icons.dark_mode),
                  title: const Text('다크 모드'),
                  subtitle: const Text('어두운 테마 사용'),
                  value: isDarkMode,
                  onChanged: (value) async {
                    await ref.read(settingsProvider.notifier).setDarkMode(value);
                    ref.read(themeModeProvider.notifier).state = value;
                  },
                ),

                const Divider(height: 32),

                // Transfer Section
                const _SectionHeader(title: '전송'),
                ListTile(
                  leading: Icon(Platform.isIOS ? Icons.photo_library : Icons.folder),
                  title: const Text('저장 위치'),
                  subtitle: Text(_getDisplaySavePath(savePath)),
                  trailing: Platform.isIOS ? null : const Icon(Icons.chevron_right),
                  onTap: Platform.isIOS ? null : () => _showSaveLocationPicker(),
                ),
                SwitchListTile(
                  secondary: const Icon(Icons.check_circle),
                  title: const Text('자동 수락'),
                  subtitle: Text(autoAccept
                      ? '같은 네트워크에서 파일 수신 가능'
                      : '파일 수신 및 기기 검색 비활성화'),
                  value: autoAccept,
                  onChanged: (value) async {
                    await ref.read(settingsProvider.notifier).setAutoAccept(value);

                    // Show feedback
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(value
                              ? '자동 수락이 활성화되었습니다. 주변 기기에서 이 기기가 표시됩니다.'
                              : '자동 수락이 비활성화되었습니다. 주변 기기에서 이 기기가 숨겨집니다.'),
                          duration: const Duration(seconds: 3),
                        ),
                      );
                    }
                  },
                ),

                const Divider(height: 32),

                // Clipboard Section
                const _SectionHeader(title: '클립보드 동기화'),
                SwitchListTile(
                  secondary: const Icon(Icons.content_paste),
                  title: const Text('클립보드 수신 허용'),
                  subtitle: const Text('다른 기기가 보낸 텍스트를 클립보드에 복사'),
                  value: clipboardReceive,
                  onChanged: (value) async {
                    await ref
                        .read(settingsProvider.notifier)
                        .setClipboardReceiveEnabled(value);
                  },
                ),
                if (Platform.isMacOS || Platform.isWindows || Platform.isLinux)
                  SwitchListTile(
                    secondary: const Icon(Icons.sync),
                    title: Row(
                      children: [
                        const Text('자동 동기화'),
                        const SizedBox(width: 8),
                        if (!isPremium) _premiumBadge(),
                      ],
                    ),
                    subtitle: const Text('복사하는 순간 허용된 기기로 자동 전송'),
                    value: isPremium && clipboardAutoSync,
                    onChanged: (value) async {
                      if (!isPremium) {
                        _showPremiumDialog();
                        return;
                      }
                      await ref
                          .read(settingsProvider.notifier)
                          .setClipboardAutoSync(value);
                      ref.read(clipboardSyncServiceProvider).syncWatchState();
                    },
                  ),
                ListTile(
                  leading: const Icon(Icons.history),
                  title: Row(
                    children: [
                      const Text('클립보드 히스토리'),
                      const SizedBox(width: 8),
                      if (!isPremium) _premiumBadge(),
                    ],
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () {
                    if (!isPremium) {
                      _showPremiumDialog();
                      return;
                    }
                    Navigator.of(context).push(MaterialPageRoute(
                        builder: (_) => const ClipboardHistoryScreen()));
                  },
                ),

                const Divider(height: 32),

                // Network Section
                const _SectionHeader(title: '네트워크'),
                const ListTile(
                  leading: Icon(Icons.wifi),
                  title: Text('포트 번호'),
                  subtitle: Text('53317 (기기 발견), 53318 (전송)'),
                ),

                const Divider(height: 32),

                // About Section
                const _SectionHeader(title: '정보'),
                ListTile(
                  leading: const Icon(Icons.info),
                  title: const Text('버전'),
                  subtitle: Text(isPremium ? '1.0.0 (Pro)' : '1.0.0'),
                  onTap: () async {
                    final now = DateTime.now();
                    if (_lastVersionTap != null &&
                        now.difference(_lastVersionTap!) >
                            const Duration(seconds: 2)) {
                      _versionTapCount = 0;
                    }
                    _lastVersionTap = now;
                    _versionTapCount++;
                    if (_versionTapCount >= 7) {
                      _versionTapCount = 0;
                      final next = !isPremium;
                      await ref.read(settingsProvider.notifier).setPremium(next);
                      ref.read(clipboardSyncServiceProvider).syncWatchState();
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                            content: Text(next
                                ? 'Pro 모드 활성화 (디버그)'
                                : 'Pro 모드 비활성화 (디버그)')));
                      }
                    }
                  },
                ),
                ListTile(
                  leading: const Icon(Icons.code),
                  title: const Text('오픈소스 라이선스'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () {
                    showLicensePage(
                      context: context,
                      applicationName: 'CrossDrop',
                      applicationVersion: '1.0.0',
                    );
                  },
                ),
                ListTile(
                  leading: const Icon(Icons.help),
                  title: const Text('도움말'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => _showHelpDialog(),
                ),

                const SizedBox(height: 32),
              ],
            ),
    );
  }

  String _formatPath(String path) {
    if (Platform.isMacOS && path.contains('/Users/')) {
      final home = '/Users/${path.split('/Users/').last.split('/').first}';
      if (path.startsWith(home)) {
        return path.replaceFirst(home, '~');
      }
    }
    return path;
  }

  String _getDisplaySavePath(String path) {
    if (Platform.isIOS) {
      return '사진 앱 (이미지/비디오)\n기타 파일: 파일 앱';
    }
    return _formatPath(path);
  }

  Future<void> _showEditDeviceNameDialog(String currentName) async {
    final controller = TextEditingController(text: currentName);

    final result = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('기기명 변경'),
        content: TextField(
          controller: controller,
          autofocus: true,
          decoration: const InputDecoration(
            labelText: '기기명',
            hintText: '새 기기명을 입력하세요',
            border: OutlineInputBorder(),
          ),
          onSubmitted: (value) => Navigator.of(context).pop(value),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('취소'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(controller.text),
            child: const Text('저장'),
          ),
        ],
      ),
    );

    if (result != null && result.isNotEmpty && result != currentName) {
      await ref.read(settingsProvider.notifier).setDeviceName(result);

      // Update transferServer and discoveryService with new device info
      final updatedDevice = await ref.read(currentDeviceProvider.future);
      ref.read(transferServerProvider).setCurrentDevice(updatedDevice);
      ref.read(discoveryServiceProvider).updateCurrentDevice(updatedDevice);

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('기기명이 "$result"(으)로 변경되었습니다')),
        );
      }
    }
  }

  Future<void> _showSaveLocationPicker() async {
    final result = await FilePicker.platform.getDirectoryPath(
      dialogTitle: '저장 위치 선택',
    );

    if (result != null) {
      await ref.read(settingsProvider.notifier).setSavePath(result);

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('저장 위치가 변경되었습니다: ${_formatPath(result)}')),
        );
      }
    }
  }

  void _showHelpDialog() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('CrossDrop 사용법'),
        content: const SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('1. 같은 WiFi 네트워크에 연결합니다.',
                  style: TextStyle(height: 1.5)),
              SizedBox(height: 8),
              Text('2. "자동 수락"을 활성화하면 주변 기기에서 이 기기를 찾을 수 있습니다.',
                  style: TextStyle(height: 1.5)),
              SizedBox(height: 8),
              Text('3. 주변 기기 목록에서 전송할 기기를 선택합니다.',
                  style: TextStyle(height: 1.5)),
              SizedBox(height: 8),
              Text('4. 파일 전송 버튼을 눌러 보낼 파일을 선택합니다.',
                  style: TextStyle(height: 1.5)),
              SizedBox(height: 8),
              Text('5. 수신 기기에서 파일 수신을 수락합니다.',
                  style: TextStyle(height: 1.5)),
              SizedBox(height: 8),
              Text('6. 전송이 완료되면 파일이 저장됩니다.',
                  style: TextStyle(height: 1.5)),
              SizedBox(height: 16),
              Text('💡 팁: QR 코드를 사용하면 더 쉽게 연결할 수 있습니다.',
                  style: TextStyle(fontWeight: FontWeight.w500)),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('확인'),
          ),
        ],
      ),
    );
  }

  Widget _premiumBadge() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: AppColors.primary100,
        borderRadius: BorderRadius.circular(4),
      ),
      child: const Text(
        'PRO',
        style: TextStyle(
          fontSize: 10,
          fontWeight: FontWeight.bold,
          color: AppColors.primary600,
        ),
      ),
    );
  }

  void _showPremiumDialog() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('CrossDrop Pro'),
        content: const Text(
          '자동 동기화와 클립보드 히스토리는 Pro 기능입니다.\n\n'
          '• 복사하는 순간 모든 기기로 자동 동기화\n'
          '• 최근 클립보드 20개 히스토리\n'
          '• 무제한 수동 전송 (무료: 하루 3회)',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('닫기'),
          ),
        ],
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;

  const _SectionHeader({required this.title});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
      child: Text(
        title,
        style: Theme.of(context).textTheme.labelLarge?.copyWith(
              color: AppColors.primary600,
              fontWeight: FontWeight.w600,
            ),
      ),
    );
  }
}
