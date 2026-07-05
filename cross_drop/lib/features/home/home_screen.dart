import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:permission_handler/permission_handler.dart';
import '../../core/models/device.dart';
import '../../core/providers/providers.dart';
import '../../core/services/clipboard_sync_service.dart';
import '../../core/services/file_sharing_service.dart';
import '../../core/services/settings_service.dart';
import '../../shared/widgets/device_card.dart';
import '../../shared/theme/app_theme.dart';
import '../transfer/transfer_screen.dart';
import '../settings/settings_screen.dart';
import '../qr/qr_screen.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  bool _isInitialized = false;
  bool _clipboardDialogOpen = false;

  @override
  void initState() {
    super.initState();
    _initServices();
    _listenToSettingsChanges();
  }

  @override
  void dispose() {
    // Release long-lived callbacks so a disposed screen never receives events
    ref.read(transferServerProvider).onClipboardReceived = null;
    final clipboardService = ref.read(clipboardSyncServiceProvider);
    clipboardService.onReceivePrompt = null;
    clipboardService.onlineDevices = null;
    super.dispose();
  }

  void _listenToSettingsChanges() {
    // Listen for settings changes and update transferServer
    ref.listenManual(settingsProvider, (previous, next) async {
      if (previous?.deviceName != next?.deviceName && next != null) {
        // Device name changed, update transferServer
        final currentDevice = await ref.read(currentDeviceProvider.future);
        ref.read(transferServerProvider).setCurrentDevice(currentDevice);
        print('CrossDrop: Updated device name to ${currentDevice.name}');
      }
    });
  }

  Future<void> _requestStoragePermission() async {
    // Check if we already have permission
    var status = await Permission.manageExternalStorage.status;
    if (status.isGranted) {
      print('CrossDrop: Storage permission already granted');
      return;
    }

    // Request permission
    status = await Permission.manageExternalStorage.request();
    if (status.isGranted) {
      print('CrossDrop: Storage permission granted');
    } else if (status.isPermanentlyDenied) {
      print('CrossDrop: Storage permission permanently denied');
      // Show dialog to guide user to settings
      if (mounted) {
        showDialog(
          context: context,
          builder: (context) => AlertDialog(
            title: const Text('저장 권한 필요'),
            content: const Text(
              '파일을 다운로드 폴더에 저장하려면 "모든 파일 액세스" 권한이 필요합니다.\n\n'
              '설정 > 앱 > CrossDrop > 권한 > 파일 및 미디어에서 "모든 파일에 대한 액세스"를 허용해주세요.',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: const Text('나중에'),
              ),
              TextButton(
                onPressed: () {
                  Navigator.pop(context);
                  openAppSettings();
                },
                child: const Text('설정으로 이동'),
              ),
            ],
          ),
        );
      }
    } else {
      print('CrossDrop: Storage permission denied');
    }
  }

  Future<void> _initServices() async {
    if (_isInitialized) return;
    _isInitialized = true;

    // Wait for widget to be built
    await Future.delayed(Duration.zero);

    // Request storage permission on Android for saving files to Downloads
    if (Platform.isAndroid) {
      await _requestStoragePermission();
    }

    // Start discovery, transfer, and web services
    final discoveryService = ref.read(discoveryServiceProvider);
    final transferServer = ref.read(transferServerProvider);
    final webServer = ref.read(webServerProvider);

    // Set up transfer request handler to check autoAccept setting
    // Use SettingsService directly to avoid race condition with provider initialization
    transferServer.onTransferRequest = (sender, files) async {
      try {
        final autoAccept = SettingsService.instance.settings.autoAccept;
        print('CrossDrop: Transfer request from ${sender.name}, autoAccept=$autoAccept');
        if (autoAccept) {
          return true; // Auto-accept when enabled
        }
        // TODO: Show dialog to ask user when auto-accept is disabled
        return false;
      } catch (e) {
        print('CrossDrop: Error checking autoAccept: $e');
        // If settings not loaded yet, reject for safety
        return false;
      }
    };

    // Get current device info first
    final currentDevice = await ref.read(currentDeviceProvider.future);

    // Set current device on transfer server for HTTP discovery
    transferServer.setCurrentDevice(currentDevice);

    await discoveryService.start();
    // Update discovery service with settings device name
    discoveryService.updateCurrentDevice(currentDevice);

    await transferServer.start();

    // Start web server for QR-based file transfer
    await webServer.start(currentDevice);

    // Wire clipboard sync
    final clipboardService = ref.read(clipboardSyncServiceProvider);
    transferServer.onClipboardReceived = (sender, text) async {
      final accepted = await clipboardService.handleIncoming(sender, text);
      if (accepted && mounted) {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(SnackBar(
              content: Text('${sender.name}의 클립보드를 받았습니다')));
      }
      return accepted;
    };
    clipboardService.onReceivePrompt = _showClipboardReceiveDialog;
    clipboardService.onlineDevices =
        () => ref.read(discoveryServiceProvider).devices;
    await clipboardService.loadHistory();
    clipboardService.syncWatchState();
  }

  Future<bool> _showClipboardReceiveDialog(Device sender, String text) async {
    if (!mounted) return false;
    // Reject a second inbound clipboard while a dialog is already open
    // (sender receives 403) — acceptable v1 behavior.
    if (_clipboardDialogOpen) return false;
    _clipboardDialogOpen = true;
    bool alwaysAllow = false;
    final preview = text.length > 100 ? '${text.substring(0, 100)}…' : text;

    try {
      final result = await showDialog<bool>(
        context: context,
        builder: (context) => StatefulBuilder(
          builder: (context, setDialogState) => AlertDialog(
            title: Text('${sender.name}의 클립보드'),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color:
                        Theme.of(context).colorScheme.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(preview),
                ),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('이 기기 항상 허용'),
                  value: alwaysAllow,
                  onChanged: (v) =>
                      setDialogState(() => alwaysAllow = v ?? false),
                ),
              ],
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(false),
                child: const Text('거절'),
              ),
              ElevatedButton(
                onPressed: () => Navigator.of(context).pop(true),
                child: const Text('클립보드에 복사'),
              ),
            ],
          ),
        ),
      );

      if (result == true && alwaysAllow) {
        await ref
            .read(settingsProvider.notifier)
            .addClipboardAllowedDevice(sender.id);
      }
      return result ?? false;
    } finally {
      _clipboardDialogOpen = false;
    }
  }

  Future<void> _sendClipboard() async {
    final devices = ref.read(discoveryServiceProvider).devices;
    if (devices.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('주변에 발견된 기기가 없습니다')));
      return;
    }

    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final text = data?.text ?? '';
    if (text.isEmpty) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('클립보드에 텍스트가 없습니다')));
      }
      return;
    }

    if (!mounted) return;
    final target = devices.length == 1
        ? devices.first
        : await showDialog<Device>(
            context: context,
            builder: (context) => SimpleDialog(
              title: const Text('클립보드를 보낼 기기'),
              children: devices
                  .map((d) => SimpleDialogOption(
                        onPressed: () => Navigator.of(context).pop(d),
                        child: Text('${d.platform.icon} ${d.name}'),
                      ))
                  .toList(),
            ),
          );
    if (target == null || !mounted) return;

    final result =
        await ref.read(clipboardSyncServiceProvider).sendTo(target, text);
    if (!mounted) return;

    switch (result) {
      case ClipboardSendResult.sent:
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('${target.name}(으)로 클립보드를 보냈습니다')));
      case ClipboardSendResult.rejected:
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('상대 기기가 클립보드 수신을 거절했습니다')));
      case ClipboardSendResult.quotaExceeded:
        showDialog(
          context: context,
          builder: (context) => AlertDialog(
            title: const Text('무료 전송 한도 도달'),
            content: const Text(
                '무료 플랜은 클립보드 전송이 하루 3회입니다.\nPro로 업그레이드하면 무제한 전송과 자동 동기화를 사용할 수 있습니다.'),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('확인'),
              ),
            ],
          ),
        );
      case ClipboardSendResult.failed:
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('클립보드 전송에 실패했습니다')));
    }
  }

  Future<void> _selectAndSendFiles(Device? targetDevice) async {
    if (Platform.isIOS) {
      // Show options for iOS: Photos or Files
      _showFileSourcePicker(targetDevice);
    } else {
      // Other platforms: use FilePicker directly
      _pickFilesAndSend(targetDevice);
    }
  }

  void _showFileSourcePicker(Device? targetDevice) {
    showModalBottomSheet(
      context: context,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_library),
              title: const Text('사진 앱에서 선택'),
              subtitle: const Text('사진 및 비디오'),
              onTap: () {
                Navigator.pop(context);
                _pickFromPhotos(targetDevice);
              },
            ),
            ListTile(
              leading: const Icon(Icons.folder),
              title: const Text('파일 앱에서 선택'),
              subtitle: const Text('모든 파일 형식'),
              onTap: () {
                Navigator.pop(context);
                _pickFilesAndSend(targetDevice);
              },
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }

  Future<void> _pickFromPhotos(Device? targetDevice) async {
    try {
      final picker = ImagePicker();
      final pickedFiles = await picker.pickMultipleMedia();

      if (pickedFiles.isEmpty) {
        return;
      }

      final filePaths = <String>[];
      for (final file in pickedFiles) {
        filePaths.add(file.path);
      }

      if (filePaths.isEmpty) {
        return;
      }

      _sendFiles(targetDevice, filePaths);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('사진 선택 오류: $e')),
        );
      }
    }
  }

  Future<void> _pickFilesAndSend(Device? targetDevice) async {
    try {
      final result = await FilePicker.platform.pickFiles(
        allowMultiple: true,
        type: FileType.any,
        withData: false,
        withReadStream: false,
      );

      if (result == null || result.files.isEmpty) {
        return;
      }

      final filePaths = <String>[];
      for (final file in result.files) {
        if (file.path != null) {
          final fileObj = File(file.path!);
          if (await fileObj.exists()) {
            filePaths.add(file.path!);
          }
        }
      }

      if (filePaths.isEmpty) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('선택한 파일을 찾을 수 없습니다')),
          );
        }
        return;
      }

      _sendFiles(targetDevice, filePaths);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('파일 선택 오류: $e')),
        );
      }
    }
  }

  void _sendFiles(Device? targetDevice, List<String> filePaths) async {
    if (targetDevice != null && mounted) {
      // Direct transfer to selected device
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => TransferScreen(
            targetDevice: targetDevice,
            filePaths: filePaths,
          ),
        ),
      );
    } else if (mounted) {
      // No device selected - add files to sharing service and show QR
      await FileSharingService.instance.addFiles(filePaths);

      if (mounted) {
        Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => const QRScreen(),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final currentDevice = ref.watch(currentDeviceProvider);
    final discoveredDevices = ref.watch(discoveredDevicesProvider);
    final selectedDevice = ref.watch(selectedDeviceProvider);
    final settings = ref.watch(settingsProvider);
    final autoAccept = settings?.autoAccept ?? false;

    return Scaffold(
      appBar: AppBar(
        title: const Text('CrossDrop'),
        actions: [
          IconButton(
            icon: const Icon(Icons.content_paste_go),
            tooltip: '클립보드 보내기',
            onPressed: _sendClipboard,
          ),
          IconButton(
            icon: const Icon(Icons.qr_code_scanner),
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const QRScreen()),
              );
            },
            tooltip: 'QR로 연결',
          ),
          IconButton(
            icon: const Icon(Icons.settings),
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const SettingsScreen()),
              );
            },
            tooltip: '설정',
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            // My Device Info
            currentDevice.when(
              data: (device) => Padding(
                padding: const EdgeInsets.all(16),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: AppColors.primary50,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.primary100),
                  ),
                  child: Row(
                    children: [
                      Text(
                        device.platform.icon,
                        style: const TextStyle(fontSize: 32),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '내 기기',
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                            Text(
                              device.name,
                              style: Theme.of(context)
                                  .textTheme
                                  .bodyLarge
                                  ?.copyWith(fontWeight: FontWeight.w600),
                            ),
                            Text(
                              device.ip,
                              style: Theme.of(context).textTheme.bodySmall,
                            ),
                          ],
                        ),
                      ),
                      // Status indicator
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: autoAccept
                              ? AppColors.success.withValues(alpha: 0.1)
                              : AppColors.warning.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              autoAccept
                                  ? Icons.visibility
                                  : Icons.visibility_off,
                              size: 14,
                              color: autoAccept
                                  ? AppColors.success
                                  : AppColors.warning,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              autoAccept ? '검색 가능' : '숨김',
                              style: TextStyle(
                                fontSize: 12,
                                color: autoAccept
                                    ? AppColors.success
                                    : AppColors.warning,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              loading: () => const Padding(
                padding: EdgeInsets.all(16),
                child: Center(child: CircularProgressIndicator()),
              ),
              error: (e, _) => Padding(
                padding: const EdgeInsets.all(16),
                child: Text('기기 정보 로드 실패: $e'),
              ),
            ),

            // Auto-accept notice if off
            if (!autoAccept)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.warning.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: AppColors.warning.withValues(alpha: 0.3),
                    ),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.info_outline,
                        size: 20,
                        color: AppColors.warning,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          '자동 수락을 활성화해야 다른 기기에서 이 기기를 찾을 수 있습니다.',
                          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                color: AppColors.warning,
                              ),
                        ),
                      ),
                      TextButton(
                        onPressed: () {
                          Navigator.of(context).push(
                            MaterialPageRoute(
                              builder: (_) => const SettingsScreen(),
                            ),
                          );
                        },
                        child: const Text('설정'),
                      ),
                    ],
                  ),
                ),
              ),

            const SizedBox(height: 8),

            // Nearby Devices Section
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    '주변 기기',
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                  discoveredDevices.when(
                    data: (devices) => Text(
                      '${devices.length}개 발견',
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                    loading: () => const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                    error: (_, __) => const SizedBox.shrink(),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),

            // Device List
            Expanded(
              child: discoveredDevices.when(
                data: (devices) {
                  if (devices.isEmpty) {
                    return Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.devices,
                            size: 64,
                            color: AppColors.gray400,
                          ),
                          const SizedBox(height: 16),
                          Text(
                            '주변에 기기가 없습니다',
                            style: Theme.of(context)
                                .textTheme
                                .bodyLarge
                                ?.copyWith(color: AppColors.gray600),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            '같은 WiFi 네트워크에 연결하고\n상대 기기에서도 CrossDrop을 실행하세요',
                            style: Theme.of(context).textTheme.bodyMedium,
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 16),
                          OutlinedButton.icon(
                            onPressed: () {
                              Navigator.of(context).push(
                                MaterialPageRoute(
                                  builder: (_) => const QRScreen(),
                                ),
                              );
                            },
                            icon: const Icon(Icons.qr_code),
                            label: const Text('QR 코드로 연결'),
                          ),
                        ],
                      ),
                    );
                  }

                  return ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: devices.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 8),
                    itemBuilder: (context, index) {
                      final device = devices[index];
                      return DeviceCard(
                        device: device,
                        isSelected: selectedDevice?.id == device.id,
                        onTap: () {
                          ref.read(selectedDeviceProvider.notifier).state =
                              selectedDevice?.id == device.id ? null : device;
                        },
                      );
                    },
                  );
                },
                loading: () => const Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      CircularProgressIndicator(),
                      SizedBox(height: 16),
                      Text('기기 검색 중...'),
                    ],
                  ),
                ),
                error: (e, _) => Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.error_outline,
                          size: 48, color: AppColors.error),
                      const SizedBox(height: 16),
                      Text('오류 발생: $e'),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed: () {
                          ref.read(discoveryServiceProvider).start();
                        },
                        child: const Text('다시 시도'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),

      // FAB for sending files
      floatingActionButton: selectedDevice != null
          ? FloatingActionButton.extended(
              onPressed: () => _selectAndSendFiles(selectedDevice),
              icon: const Icon(Icons.send),
              label: const Text('파일 전송'),
            )
          : FloatingActionButton.extended(
              onPressed: () => _selectAndSendFiles(null),
              icon: const Icon(Icons.upload_file),
              label: const Text('파일 선택'),
            ),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
    );
  }
}
