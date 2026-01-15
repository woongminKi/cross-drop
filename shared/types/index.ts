// ============================================
// Device Types
// ============================================

export interface Device {
  id: string
  name: string
  type: 'mobile' | 'tablet' | 'desktop'
}

// ============================================
// WebRTC Signaling Types
// ============================================

export interface SignalingMessage {
  type: 'offer' | 'answer' | 'ice-candidate'
  roomId: string
  payload: RTCSessionDescriptionInit | RTCIceCandidateInit
  from?: string
}

// ============================================
// File Transfer Types
// ============================================

export interface FileMetadata {
  id: string
  name: string
  size: number
  type: string
}

export interface TransferRequest {
  senderId: string
  senderName: string
  files: FileMetadata[]
}

export interface TransferProgress {
  fileId: string
  progress: number // 0-100
  status: 'pending' | 'transferring' | 'completed' | 'error'
  error?: string
}

// ============================================
// Room Types
// ============================================

export interface Room {
  id: string
  creatorId: string
  participants: string[]
  createdAt: string
}

export interface RoomInvite {
  roomId: string
  from: Device
}

// ============================================
// Socket Events
// ============================================

export interface ServerToClientEvents {
  'devices:update': (devices: Device[]) => void
  'device:joined': (device: Device) => void
  'device:left': (deviceId: string) => void
  'room:invite': (invite: RoomInvite) => void
  'room:user-joined': (data: { userId: string; device: Device }) => void
  'room:user-left': (data: { userId: string }) => void
  'signaling': (message: SignalingMessage) => void
  'transfer:request': (request: TransferRequest) => void
  'transfer:accept': (data: { requestId: string }) => void
  'transfer:reject': (data: { requestId: string }) => void
}

export interface ClientToServerEvents {
  'device:register': (device: Omit<Device, 'id'>) => void
  'room:create': (data: { roomId: string; targetDeviceId: string }) => void
  'room:join': (data: { roomId: string }) => void
  'room:leave': (data: { roomId: string }) => void
  'signaling': (message: SignalingMessage) => void
  'transfer:request': (request: TransferRequest) => void
  'transfer:accept': (data: { requestId: string }) => void
  'transfer:reject': (data: { requestId: string }) => void
}
