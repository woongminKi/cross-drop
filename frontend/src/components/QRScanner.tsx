import { useState, useRef } from 'react'
import { Html5Qrcode } from 'html5-qrcode'

interface QRScannerProps {
  onScan: (roomId: string) => void
}

export default function QRScanner({ onScan }: QRScannerProps) {
  const [isScanning, setIsScanning] = useState(false)
  const scannerRef = useRef<Html5Qrcode | null>(null)

  const startScanning = async () => {
    setIsScanning(true)
    
    try {
      const html5QrCode = new Html5Qrcode('qr-reader')
      scannerRef.current = html5QrCode

      await html5QrCode.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 200, height: 200 } },
        (decodedText) => {
          // QR 코드에서 roomId 추출
          const match = decodedText.match(/\/transfer\/(.+)$/)
          if (match?.[1]) {
            stopScanning()
            onScan(match[1])
          }
        },
        () => {} // 에러 무시
      )
    } catch (err) {
      console.error('QR 스캐너 시작 실패:', err)
      setIsScanning(false)
    }
  }

  const stopScanning = async () => {
    if (scannerRef.current) {
      await scannerRef.current.stop()
      scannerRef.current = null
    }
    setIsScanning(false)
  }

  return (
    <div className="bg-slate-800 rounded-xl p-4 flex flex-col items-center">
      <p className="text-sm text-slate-400 mb-3">QR 스캔</p>
      
      {isScanning ? (
        <div className="w-full">
          <div id="qr-reader" className="rounded-lg overflow-hidden" />
          <button
            onClick={stopScanning}
            className="mt-2 w-full text-sm text-red-400 hover:text-red-300"
          >
            취소
          </button>
        </div>
      ) : (
        <button
          onClick={startScanning}
          className="w-[100px] h-[100px] bg-slate-700 rounded-lg flex flex-col items-center justify-center hover:bg-slate-600 transition-colors"
        >
          <span className="text-3xl mb-1">📷</span>
          <span className="text-xs text-slate-400">탭하여 스캔</span>
        </button>
      )}
    </div>
  )
}
