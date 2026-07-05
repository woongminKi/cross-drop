import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/device.dart';
import '../../core/models/transfer_session.dart';
import '../../core/providers/providers.dart';
import '../../shared/widgets/transfer_progress_card.dart';
import '../../shared/theme/app_theme.dart';

class TransferScreen extends ConsumerStatefulWidget {
  final Device targetDevice;
  final List<String> filePaths;

  const TransferScreen({
    super.key,
    required this.targetDevice,
    required this.filePaths,
  });

  @override
  ConsumerState<TransferScreen> createState() => _TransferScreenState();
}

class _TransferScreenState extends ConsumerState<TransferScreen> {
  TransferSession? _session;
  bool _isStarted = false;

  @override
  void initState() {
    super.initState();
    _startTransfer();
  }

  Future<void> _startTransfer() async {
    if (_isStarted) return;
    _isStarted = true;

    final transferService = ref.read(fileTransferServiceProvider);

    final session = await transferService.sendFiles(
      targetDevice: widget.targetDevice,
      filePaths: widget.filePaths,
      onProgress: (progress, currentFileIndex) {
        // Progress updates come through the stream
      },
    );

    if (mounted) {
      setState(() {
        _session = session;
      });
    }
  }

  void _cancelTransfer() {
    if (_session != null) {
      ref.read(fileTransferServiceProvider).cancelTransfer(_session!.id);
    }
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final transferStream = ref.watch(activeTransfersProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text('파일 전송'),
        leading: IconButton(
          icon: const Icon(Icons.close),
          onPressed: () {
            if (_session?.status.isActive == true) {
              _showCancelConfirmDialog();
            } else {
              Navigator.of(context).pop();
            }
          },
        ),
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              // Target Device Info
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppColors.gray50,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: AppColors.primary100,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Center(
                        child: Text(
                          widget.targetDevice.platform.icon,
                          style: const TextStyle(fontSize: 24),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            widget.targetDevice.name,
                            style: Theme.of(context)
                                .textTheme
                                .bodyLarge
                                ?.copyWith(fontWeight: FontWeight.w600),
                          ),
                          Text(
                            widget.targetDevice.ip,
                            style: Theme.of(context).textTheme.bodySmall,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),

              // Transfer Status
              transferStream.when(
                data: (session) {
                  if (_session != null && session.id == _session!.id) {
                    _session = session;
                  }

                  if (_session == null) {
                    return const Expanded(
                      child: Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            CircularProgressIndicator(),
                            SizedBox(height: 16),
                            Text('전송 준비 중...'),
                          ],
                        ),
                      ),
                    );
                  }

                  return Expanded(
                    child: Column(
                      children: [
                        TransferProgressCard(
                          session: _session!,
                          onCancel: _session!.status.isActive
                              ? _cancelTransfer
                              : null,
                        ),
                        const Spacer(),

                        // Action button based on status
                        if (_session!.status.isFinished)
                          SizedBox(
                            width: double.infinity,
                            child: ElevatedButton(
                              onPressed: () => Navigator.of(context).pop(),
                              child: Text(
                                _session!.status == TransferStatus.completed
                                    ? '완료'
                                    : '닫기',
                              ),
                            ),
                          ),
                      ],
                    ),
                  );
                },
                loading: () => const Expanded(
                  child: Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        CircularProgressIndicator(),
                        SizedBox(height: 16),
                        Text('전송 요청 중...'),
                      ],
                    ),
                  ),
                ),
                error: (e, _) => Expanded(
                  child: Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.error_outline,
                            size: 64, color: AppColors.error),
                        const SizedBox(height: 16),
                        Text(
                          '전송 오류',
                          style: Theme.of(context).textTheme.headlineMedium,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          e.toString(),
                          textAlign: TextAlign.center,
                          style: Theme.of(context).textTheme.bodyMedium,
                        ),
                        const SizedBox(height: 24),
                        ElevatedButton(
                          onPressed: () => Navigator.of(context).pop(),
                          child: const Text('닫기'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _showCancelConfirmDialog() async {
    final result = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('전송 취소'),
        content: const Text('진행 중인 전송을 취소하시겠습니까?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('아니오'),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('예'),
          ),
        ],
      ),
    );

    if (result == true && mounted) {
      _cancelTransfer();
    }
  }
}
