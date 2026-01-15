import type { TransferFile } from '../pages/TransferPage'

interface TransferProgressProps {
  files: TransferFile[]
  totalProgress: number
  completedCount: number
}

export default function TransferProgress({ 
  files, 
  totalProgress, 
  completedCount 
}: TransferProgressProps) {
  return (
    <div className="space-y-4">
      {/* 파일 목록 */}
      <div className="bg-slate-800 rounded-xl divide-y divide-slate-700">
        {files.map((file) => (
          <div key={file.id} className="p-4 flex items-center gap-3">
            <span className="text-xl">{getFileEmoji(file.name)}</span>
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{file.name}</p>
              <p className="text-xs text-slate-500">{formatFileSize(file.size)}</p>
            </div>
            <div className="flex-shrink-0">
              {file.status === 'completed' && (
                <span className="text-green-400">✅</span>
              )}
              {file.status === 'transferring' && (
                <span className="text-primary-400 text-sm">{file.progress}%</span>
              )}
              {file.status === 'pending' && (
                <span className="text-slate-500">⏳</span>
              )}
              {file.status === 'error' && (
                <span className="text-red-400">❌</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* 전체 진행률 */}
      <div className="bg-slate-800 rounded-xl p-4">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-slate-400">전체 진행률</span>
          <span>{completedCount}/{files.length} 완료</span>
        </div>
        <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
          <div 
            className="h-full bg-primary-500 transition-all duration-300"
            style={{ width: `${totalProgress}%` }}
          />
        </div>
        <p className="text-center text-xs text-slate-500 mt-2">
          {totalProgress < 100 ? `약 ${estimateTime(files)} 남음` : '전송 완료!'}
        </p>
      </div>
    </div>
  )
}

function getFileEmoji(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase()
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'].includes(ext || '')) return '📷'
  if (['mp4', 'mov', 'avi', 'mkv'].includes(ext || '')) return '🎬'
  if (['pdf'].includes(ext || '')) return '📕'
  if (['doc', 'docx'].includes(ext || '')) return '📄'
  if (['xls', 'xlsx'].includes(ext || '')) return '📊'
  if (['zip', 'rar', '7z'].includes(ext || '')) return '📦'
  return '📁'
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`
}

function estimateTime(files: TransferFile[]): string {
  const remaining = files.filter(f => f.status !== 'completed').length
  // 간단한 추정: 파일당 10초 가정
  const seconds = remaining * 10
  if (seconds < 60) return `${seconds}초`
  return `${Math.ceil(seconds / 60)}분`
}
