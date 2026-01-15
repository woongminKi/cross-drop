import { useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import FileSelector from '../components/FileSelector'
import TransferProgress from '../components/TransferProgress'
import ReceiveModal from '../components/ReceiveModal'
import { useTransferStore } from '../stores/transferStore'

export interface TransferFile {
  id: string
  name: string
  size: number
  progress: number
  status: 'pending' | 'transferring' | 'completed' | 'error'
}

export default function TransferPage() {
  const { roomId } = useParams<{ roomId: string }>()
  const navigate = useNavigate()
  const [files, setFiles] = useState<TransferFile[]>([])
  const { isReceiving, incomingRequest, acceptTransfer, rejectTransfer } = useTransferStore()

  const handleFilesSelected = useCallback((selectedFiles: File[]) => {
    const newFiles: TransferFile[] = selectedFiles.map(file => ({
      id: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      progress: 0,
      status: 'pending',
    }))
    setFiles(prev => [...prev, ...newFiles])
  }, [])

  const handleSend = useCallback(() => {
    // TODO: WebRTC를 통한 파일 전송 시작
    setFiles(prev => prev.map(f => ({ ...f, status: 'transferring' as const })))
  }, [])

  const handleCancel = useCallback(() => {
    // 전송 취소 및 뒤로 가기
    navigate('/')
  }, [navigate])

  const totalProgress = files.length > 0
    ? Math.round(files.reduce((sum, f) => sum + f.progress, 0) / files.length)
    : 0

  const completedCount = files.filter(f => f.status === 'completed').length

  return (
    <div className="container mx-auto px-4 py-8 max-w-lg">
      {/* 헤더 */}
      <header className="flex items-center gap-4 mb-8">
        <button 
          onClick={() => navigate('/')}
          className="p-2 rounded-lg hover:bg-slate-800"
        >
          <BackIcon />
        </button>
        <h1 className="text-xl font-semibold">파일 전송</h1>
      </header>

      {/* 연결 상태 */}
      <section className="bg-slate-800 rounded-xl p-4 mb-6 text-center">
        <p className="text-slate-400 text-sm mb-1">연결된 기기</p>
        <p className="font-medium flex items-center justify-center gap-2">
          <span>💻</span>
          <span>Windows-PC</span>
        </p>
        <p className="text-xs text-slate-500 mt-1">Room: {roomId}</p>
      </section>

      {/* 파일 선택 */}
      {files.length === 0 && (
        <FileSelector onFilesSelected={handleFilesSelected} />
      )}

      {/* 전송 진행률 */}
      {files.length > 0 && (
        <>
          <TransferProgress 
            files={files}
            totalProgress={totalProgress}
            completedCount={completedCount}
          />

          <div className="mt-6 flex gap-3">
            {files.some(f => f.status === 'pending') && (
              <button
                onClick={handleSend}
                className="flex-1 bg-primary-600 hover:bg-primary-700 text-white py-3 rounded-xl font-medium transition-colors"
              >
                보내기
              </button>
            )}
            <button
              onClick={handleCancel}
              className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-xl font-medium transition-colors"
            >
              {files.some(f => f.status === 'transferring') ? '전송 취소' : '돌아가기'}
            </button>
          </div>
        </>
      )}

      {/* 수신 확인 모달 */}
      {isReceiving && incomingRequest && (
        <ReceiveModal
          senderName={incomingRequest.senderName}
          files={incomingRequest.files}
          onAccept={acceptTransfer}
          onReject={rejectTransfer}
        />
      )}
    </div>
  )
}

function BackIcon() {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
    </svg>
  )
}
