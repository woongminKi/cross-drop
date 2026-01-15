interface ReceiveModalProps {
  senderName: string
  files: { name: string; size: number }[]
  onAccept: () => void
  onReject: () => void
}

export default function ReceiveModal({ 
  senderName, 
  files, 
  onAccept, 
  onReject 
}: ReceiveModalProps) {
  const totalSize = files.reduce((sum, f) => sum + f.size, 0)

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
      <div className="bg-slate-800 rounded-2xl p-6 max-w-sm w-full shadow-xl">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-primary-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">📥</span>
          </div>
          <h2 className="text-lg font-semibold mb-1">파일 수신 요청</h2>
          <p className="text-slate-400">
            <span className="text-white font-medium">{senderName}</span>님이 파일을 보내려 합니다
          </p>
        </div>

        <div className="bg-slate-700/50 rounded-xl p-3 mb-6">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-slate-400">파일 수</span>
            <span>{files.length}개</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">총 크기</span>
            <span>{formatFileSize(totalSize)}</span>
          </div>
          {files.length <= 3 && (
            <div className="mt-3 pt-3 border-t border-slate-600">
              {files.map((file, i) => (
                <p key={i} className="text-sm text-slate-300 truncate">
                  • {file.name}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onReject}
            className="py-3 px-4 rounded-xl font-medium bg-slate-700 hover:bg-slate-600 transition-colors"
          >
            거절
          </button>
          <button
            onClick={onAccept}
            className="py-3 px-4 rounded-xl font-medium bg-primary-600 hover:bg-primary-700 transition-colors"
          >
            수락
          </button>
        </div>
      </div>
    </div>
  )
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`
}
