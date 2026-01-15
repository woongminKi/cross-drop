import { create } from 'zustand'

interface IncomingRequest {
  senderId: string
  senderName: string
  files: { name: string; size: number }[]
}

interface TransferState {
  isReceiving: boolean
  incomingRequest: IncomingRequest | null
  setIncomingRequest: (request: IncomingRequest | null) => void
  acceptTransfer: () => void
  rejectTransfer: () => void
}

export const useTransferStore = create<TransferState>((set, get) => ({
  isReceiving: false,
  incomingRequest: null,
  
  setIncomingRequest: (request) => set({ 
    isReceiving: request !== null,
    incomingRequest: request 
  }),
  
  acceptTransfer: () => {
    const { incomingRequest } = get()
    if (incomingRequest) {
      // TODO: WebRTC를 통해 수락 메시지 전송
      console.log('Transfer accepted from:', incomingRequest.senderId)
    }
    set({ isReceiving: false, incomingRequest: null })
  },
  
  rejectTransfer: () => {
    const { incomingRequest } = get()
    if (incomingRequest) {
      // TODO: WebRTC를 통해 거절 메시지 전송
      console.log('Transfer rejected from:', incomingRequest.senderId)
    }
    set({ isReceiving: false, incomingRequest: null })
  },
}))
