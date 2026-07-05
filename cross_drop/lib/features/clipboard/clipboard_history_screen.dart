import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../core/providers/providers.dart';
import '../../core/services/clipboard_sync_service.dart';

class ClipboardHistoryScreen extends ConsumerWidget {
  const ClipboardHistoryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final service = ref.watch(clipboardSyncServiceProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('클립보드 히스토리')),
      body: StreamBuilder<List<ClipboardHistoryEntry>>(
        stream: service.historyStream,
        initialData: service.history,
        builder: (context, snapshot) {
          final entries = snapshot.data ?? const <ClipboardHistoryEntry>[];
          if (entries.isEmpty) {
            return const Center(
              child: Text('아직 받은 클립보드가 없습니다.\n다른 기기에서 클립보드를 보내보세요.',
                  textAlign: TextAlign.center),
            );
          }
          return ListView.separated(
            itemCount: entries.length,
            separatorBuilder: (_, _) => const Divider(height: 1),
            itemBuilder: (context, index) {
              final entry = entries[index];
              return ListTile(
                leading: const Icon(Icons.content_paste),
                title: Text(
                  entry.text,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                subtitle: Text(
                    '${entry.deviceName} • ${DateFormat('M/d HH:mm').format(entry.timestamp)}'),
                trailing: const Icon(Icons.copy, size: 18),
                onTap: () async {
                  await Clipboard.setData(ClipboardData(text: entry.text));
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('클립보드에 복사되었습니다')));
                  }
                },
              );
            },
          );
        },
      ),
    );
  }
}
