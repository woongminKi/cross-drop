// 백엔드 전용 타입 (shared에서 가져오지 못할 때 대비)
export interface Device {
  id: string
  name: string
  type: 'mobile' | 'tablet' | 'desktop'
}

export interface SignalingMessage {
  type: 'offer' | 'answer' | 'ice-candidate'
  roomId: string
  payload: RTCSessionDescriptionInit | RTCIceCandidateInit
  from?: string
}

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
