import { io, Socket } from 'socket.io-client'
import type { Device, SignalingMessage } from '@shared/types'
import { useDeviceStore } from '../stores/deviceStore'

class SocketService {
  private socket: Socket | null = null

  connect() {
    if (this.socket?.connected) return

    this.socket = io(window.location.origin, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    })

    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket?.id)
    })

    this.socket.on('disconnect', () => {
      console.log('Socket disconnected')
    })

    // 주변 기기 목록 업데이트
    this.socket.on('devices:update', (devices: Device[]) => {
      const store = useDeviceStore.getState()
      store.setNearbyDevices(devices.filter(d => d.id !== this.socket?.id))
    })

    // 새 기기 발견
    this.socket.on('device:joined', (device: Device) => {
      const store = useDeviceStore.getState()
      if (device.id !== this.socket?.id) {
        store.addNearbyDevice(device)
      }
    })

    // 기기 나감
    this.socket.on('device:left', (deviceId: string) => {
      const store = useDeviceStore.getState()
      store.removeNearbyDevice(deviceId)
    })
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
    }
  }

  getSocketId(): string | undefined {
    return this.socket?.id
  }

  // 기기 정보 등록
  registerDevice(device: Omit<Device, 'id'>) {
    this.socket?.emit('device:register', device)
  }

  // Room 생성 (P2P 연결을 위한)
  createRoom(roomId: string, targetDeviceId: string) {
    this.socket?.emit('room:create', { roomId, targetDeviceId })
  }

  // Room 참가
  joinRoom(roomId: string) {
    this.socket?.emit('room:join', { roomId })
  }

  // Room 나가기
  leaveRoom(roomId: string) {
    this.socket?.emit('room:leave', { roomId })
  }

  // WebRTC Signaling 메시지 전송
  sendSignaling(message: SignalingMessage) {
    this.socket?.emit('signaling', message)
  }

  // WebRTC Signaling 메시지 수신 리스너
  onSignaling(callback: (message: SignalingMessage) => void) {
    this.socket?.on('signaling', callback)
    return () => {
      this.socket?.off('signaling', callback)
    }
  }
}

export const socketService = new SocketService()
