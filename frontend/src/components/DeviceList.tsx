import type { Device } from '@shared/types'

interface DeviceListProps {
  devices: Device[]
  onSelect: (deviceId: string) => void
}

export default function DeviceList({ devices, onSelect }: DeviceListProps) {
  if (devices.length === 0) {
    return (
      <div className="bg-slate-800 rounded-xl p-6 text-center">
        <p className="text-slate-400">주변에서 기기를 찾는 중...</p>
        <div className="mt-3 flex justify-center">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-slate-800 rounded-xl divide-y divide-slate-700">
      {devices.map((device) => (
        <button
          key={device.id}
          onClick={() => onSelect(device.id)}
          className="w-full flex items-center justify-between p-4 hover:bg-slate-700 transition-colors first:rounded-t-xl last:rounded-b-xl"
        >
          <div className="flex items-center gap-3">
            <span className="text-xl">{getDeviceEmoji(device.type)}</span>
            <span className="font-medium">{device.name}</span>
          </div>
          <span className="text-primary-400 text-sm">연결</span>
        </button>
      ))}
    </div>
  )
}

function getDeviceEmoji(type: Device['type']): string {
  switch (type) {
    case 'mobile': return '📱'
    case 'tablet': return '📱'
    case 'desktop': return '💻'
    default: return '📱'
  }
}
