import 'package:flutter/material.dart';
import '../../core/models/transfer_session.dart';
import '../theme/app_theme.dart';

class TransferProgressCard extends StatelessWidget {
  final TransferSession session;
  final VoidCallback? onCancel;

  const TransferProgressCard({
    super.key,
    required this.session,
    this.onCancel,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header
            Row(
              children: [
                Text(
                  session.sender.platform.icon,
                  style: const TextStyle(fontSize: 24),
                ),
                const SizedBox(width: 8),
                const Icon(Icons.arrow_forward, size: 16),
                const SizedBox(width: 8),
                Text(
                  session.receiver.platform.icon,
                  style: const TextStyle(fontSize: 24),
                ),
                const Spacer(),
                _buildStatusBadge(context),
              ],
            ),
            const SizedBox(height: 12),

            // Device names
            Text(
              '${session.sender.name} → ${session.receiver.name}',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 16),

            // Progress
            if (session.status == TransferStatus.transferring) ...[
              // Current file
              if (session.currentFile != null) ...[
                Row(
                  children: [
                    Text(
                      session.currentFile!.icon,
                      style: const TextStyle(fontSize: 16),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        session.currentFile!.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                    ),
                    Text(
                      '${(session.progress * 100).toStringAsFixed(0)}%',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            fontWeight: FontWeight.w600,
                            color: AppColors.primary500,
                          ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
              ],

              // Progress bar
              ClipRRect(
                borderRadius: BorderRadius.circular(4),
                child: LinearProgressIndicator(
                  value: session.progress,
                  minHeight: 8,
                  backgroundColor: AppColors.gray200,
                  valueColor: const AlwaysStoppedAnimation(AppColors.primary500),
                ),
              ),
              const SizedBox(height: 8),

              // File count
              Text(
                '파일 ${session.currentFileIndex + 1}/${session.files.length} • ${session.formattedTotalSize}',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ],

            // File list for pending/completed
            if (session.status == TransferStatus.pending ||
                session.status == TransferStatus.completed) ...[
              const Divider(),
              ...session.files.take(3).map((file) => Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      children: [
                        Text(file.icon),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            file.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        Text(
                          file.formattedSize,
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                      ],
                    ),
                  )),
              if (session.files.length > 3)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(
                    '외 ${session.files.length - 3}개 파일',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                ),
            ],

            // Cancel button
            if (session.status.isActive && onCancel != null) ...[
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: onCancel,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.error,
                    side: const BorderSide(color: AppColors.error),
                  ),
                  child: const Text('전송 취소'),
                ),
              ),
            ],

            // Error message
            if (session.errorMessage != null) ...[
              const SizedBox(height: 8),
              Text(
                session.errorMessage!,
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: AppColors.error,
                    ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildStatusBadge(BuildContext context) {
    Color bgColor;
    Color textColor;

    switch (session.status) {
      case TransferStatus.pending:
        bgColor = AppColors.warning.withValues(alpha: 0.1);
        textColor = AppColors.warning;
        break;
      case TransferStatus.accepted:
      case TransferStatus.transferring:
        bgColor = AppColors.primary100;
        textColor = AppColors.primary600;
        break;
      case TransferStatus.completed:
        bgColor = AppColors.success.withValues(alpha: 0.1);
        textColor = AppColors.success;
        break;
      case TransferStatus.rejected:
      case TransferStatus.failed:
      case TransferStatus.cancelled:
        bgColor = AppColors.error.withValues(alpha: 0.1);
        textColor = AppColors.error;
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        session.status.displayName,
        style: TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w600,
          color: textColor,
        ),
      ),
    );
  }
}
