import type { SignalingMessage } from '@shared/types'
import { socketService } from './socketService'

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
}

const CHUNK_SIZE = 16 * 1024 // 16KB chunks

export class WebRTCService {
  private peerConnection: RTCPeerConnection | null = null
  private dataChannel: RTCDataChannel | null = null
  private roomId: string
  private onProgressCallback?: (progress: number) => void
  private onFileReceivedCallback?: (file: Blob, filename: string) => void
  private onConnectionStateChange?: (state: RTCPeerConnectionState) => void

  constructor(roomId: string) {
    this.roomId = roomId
    this.setupSignalingListener()
  }

  private setupSignalingListener() {
    socketService.onSignaling((message) => {
      if (message.roomId !== this.roomId) return
      this.handleSignalingMessage(message)
    })
  }

  private async handleSignalingMessage(message: SignalingMessage) {
    switch (message.type) {
      case 'offer':
        await this.handleOffer(message.payload as RTCSessionDescriptionInit)
        break
      case 'answer':
        await this.handleAnswer(message.payload as RTCSessionDescriptionInit)
        break
      case 'ice-candidate':
        await this.handleIceCandidate(message.payload as RTCIceCandidateInit)
        break
    }
  }

  async createConnection(): Promise<void> {
    this.peerConnection = new RTCPeerConnection(ICE_SERVERS)

    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        socketService.sendSignaling({
          type: 'ice-candidate',
          roomId: this.roomId,
          payload: event.candidate.toJSON(),
        })
      }
    }

    this.peerConnection.onconnectionstatechange = () => {
      const state = this.peerConnection?.connectionState
      if (state) {
        this.onConnectionStateChange?.(state)
      }
    }

    // Data channel 생성 (송신자)
    this.dataChannel = this.peerConnection.createDataChannel('fileTransfer', {
      ordered: true,
    })
    this.setupDataChannel(this.dataChannel)

    // Offer 생성 및 전송
    const offer = await this.peerConnection.createOffer()
    await this.peerConnection.setLocalDescription(offer)

    socketService.sendSignaling({
      type: 'offer',
      roomId: this.roomId,
      payload: offer,
    })
  }

  private async handleOffer(offer: RTCSessionDescriptionInit) {
    this.peerConnection = new RTCPeerConnection(ICE_SERVERS)

    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        socketService.sendSignaling({
          type: 'ice-candidate',
          roomId: this.roomId,
          payload: event.candidate.toJSON(),
        })
      }
    }

    this.peerConnection.onconnectionstatechange = () => {
      const state = this.peerConnection?.connectionState
      if (state) {
        this.onConnectionStateChange?.(state)
      }
    }

    // Data channel 수신 (수신자)
    this.peerConnection.ondatachannel = (event) => {
      this.dataChannel = event.channel
      this.setupDataChannel(this.dataChannel)
    }

    await this.peerConnection.setRemoteDescription(offer)
    const answer = await this.peerConnection.createAnswer()
    await this.peerConnection.setLocalDescription(answer)

    socketService.sendSignaling({
      type: 'answer',
      roomId: this.roomId,
      payload: answer,
    })
  }

  private async handleAnswer(answer: RTCSessionDescriptionInit) {
    await this.peerConnection?.setRemoteDescription(answer)
  }

  private async handleIceCandidate(candidate: RTCIceCandidateInit) {
    await this.peerConnection?.addIceCandidate(candidate)
  }

  private setupDataChannel(channel: RTCDataChannel) {
    channel.binaryType = 'arraybuffer'

    let receivedChunks: ArrayBuffer[] = []
    let expectedSize = 0
    let currentFilename = ''

    channel.onopen = () => {
      console.log('Data channel opened')
    }

    channel.onclose = () => {
      console.log('Data channel closed')
    }

    channel.onmessage = (event) => {
      if (typeof event.data === 'string') {
        // 메타데이터 메시지
        const meta = JSON.parse(event.data)
        if (meta.type === 'file-start') {
          currentFilename = meta.filename
          expectedSize = meta.size
          receivedChunks = []
        } else if (meta.type === 'file-end') {
          const blob = new Blob(receivedChunks)
          this.onFileReceivedCallback?.(blob, currentFilename)
          receivedChunks = []
        }
      } else {
        // 파일 청크
        receivedChunks.push(event.data)
        const receivedSize = receivedChunks.reduce((sum, chunk) => sum + chunk.byteLength, 0)
        const progress = Math.round((receivedSize / expectedSize) * 100)
        this.onProgressCallback?.(progress)
      }
    }
  }

  async sendFile(file: File): Promise<void> {
    if (!this.dataChannel || this.dataChannel.readyState !== 'open') {
      throw new Error('Data channel not ready')
    }

    // 파일 시작 메타데이터 전송
    this.dataChannel.send(JSON.stringify({
      type: 'file-start',
      filename: file.name,
      size: file.size,
    }))

    // 파일을 청크로 분할하여 전송
    const arrayBuffer = await file.arrayBuffer()
    let offset = 0

    while (offset < arrayBuffer.byteLength) {
      const chunk = arrayBuffer.slice(offset, offset + CHUNK_SIZE)
      
      // 버퍼가 가득 찼으면 대기
      while (this.dataChannel.bufferedAmount > CHUNK_SIZE * 10) {
        await new Promise(resolve => setTimeout(resolve, 10))
      }
      
      this.dataChannel.send(chunk)
      offset += CHUNK_SIZE
      
      const progress = Math.round((offset / file.size) * 100)
      this.onProgressCallback?.(Math.min(progress, 100))
    }

    // 파일 끝 메타데이터 전송
    this.dataChannel.send(JSON.stringify({
      type: 'file-end',
      filename: file.name,
    }))
  }

  onProgress(callback: (progress: number) => void) {
    this.onProgressCallback = callback
  }

  onFileReceived(callback: (file: Blob, filename: string) => void) {
    this.onFileReceivedCallback = callback
  }

  onStateChange(callback: (state: RTCPeerConnectionState) => void) {
    this.onConnectionStateChange = callback
  }

  close() {
    this.dataChannel?.close()
    this.peerConnection?.close()
    this.dataChannel = null
    this.peerConnection = null
  }
}
