import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import DeviceList from '../components/DeviceList'
import QRCodeDisplay from '../components/QRCodeDisplay'
import QRScanner from '../components/QRScanner'
import { useDeviceStore } from '../stores/deviceStore'
import { socketService } from '../services/socketService'

export default function HomePage() {
  const navigate = useNavigate()
  const { myDevice, nearbyDevices, setMyDevice } = useDeviceStore()

  useEffect(() => {
    // 소켓 연결 및 기기 등록
    socketService.connect()
    
    // 내 기기 정보 설정
    const deviceName = getDeviceName()
    setMyDevice({
      id: socketService.getSocketId() || crypto.randomUUID(),
      name: deviceName,
      type: getDeviceType(),
    })

    return () => {
      socketService.disconnect()
    }
  }, [setMyDevice])

  const handleDeviceSelect = (deviceId: string) => {
    // 선택한 기기와 연결을 위한 room 생성
    const roomId = crypto.randomUUID().slice(0, 8)
    socketService.createRoom(roomId, deviceId)
    navigate(`/transfer/${roomId}`)
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-lg">
      {/* 헤더 */}
      <header className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold text-primary-400">CrossDrop</h1>
        <button className="p-2 rounded-lg hover:bg-slate-800">
          <SettingsIcon />
        </button>
      </header>

      {/* 내 기기 정보 */}
      <section className="bg-slate-800 rounded-xl p-4 mb-6">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{getDeviceEmoji(myDevice?.type)}</span>
          <div>
            <p className="text-sm text-slate-400">내 기기</p>
            <p className="font-medium">{myDevice?.name || '연결 중...'}</p>
          </div>
        </div>
      </section>

      {/* 주변 기기 목록 */}
      <section className="mb-6">
        <h2 className="text-lg font-semibold mb-3 text-slate-300">주변 기기</h2>
        <DeviceList 
          devices={nearbyDevices} 
          onSelect={handleDeviceSelect} 
        />
      </section>

      {/* 파일 전송 버튼 */}
      <section className="grid grid-cols-2 gap-3 mb-6">
        <button className="flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white py-3 px-4 rounded-xl font-medium transition-colors">
          <span>📷</span>
          <span>사진 보내기</span>
        </button>
        <button className="flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 text-white py-3 px-4 rounded-xl font-medium transition-colors">
          <span>📁</span>
          <span>파일 보내기</span>
        </button>
      </section>

      {/* QR 코드 연결 */}
      <section className="border-t border-slate-700 pt-6">
        <p className="text-center text-slate-400 mb-4">또는</p>
        <div className="grid grid-cols-2 gap-4">
          <QRCodeDisplay roomId={myDevice?.id || ''} />
          <QRScanner onScan={(roomId) => navigate(`/transfer/${roomId}`)} />
        </div>
      </section>
    </div>
  )
}

// 유틸리티 함수들
function getDeviceName(): string {
  const userAgent = navigator.userAgent
  if (/iPhone/.test(userAgent)) return 'iPhone'
  if (/iPad/.test(userAgent)) return 'iPad'
  if (/Android/.test(userAgent)) return 'Android'
  if (/Mac/.test(userAgent)) return 'MacBook'
  if (/Windows/.test(userAgent)) return 'Windows PC'
  return 'Unknown Device'
}

function getDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  const userAgent = navigator.userAgent
  if (/iPhone|Android.*Mobile/.test(userAgent)) return 'mobile'
  if (/iPad|Android/.test(userAgent)) return 'tablet'
  return 'desktop'
}

function getDeviceEmoji(type?: string): string {
  switch (type) {
    case 'mobile': return '📱'
    case 'tablet': return '📱'
    case 'desktop': return '💻'
    default: return '📱'
  }
}

function SettingsIcon() {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  )
}
