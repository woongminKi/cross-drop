import { QRCodeSVG } from 'qrcode.react'

interface QRCodeDisplayProps {
  roomId: string
}

export default function QRCodeDisplay({ roomId }: QRCodeDisplayProps) {
  const qrValue = `${window.location.origin}/transfer/${roomId}`

  return (
    <div className="bg-slate-800 rounded-xl p-4 flex flex-col items-center">
      <p className="text-sm text-slate-400 mb-3">내 QR 코드</p>
      <div className="bg-white p-2 rounded-lg">
        <QRCodeSVG 
          value={qrValue} 
          size={100}
          level="M"
        />
      </div>
      <p className="text-xs text-slate-500 mt-2">스캔하여 연결</p>
    </div>
  )
}
