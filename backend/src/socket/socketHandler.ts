import { Server as HttpServer } from 'http'
import { Server, Socket } from 'socket.io'
import { DeviceManager } from '../services/deviceManager.js'
import { RoomManager } from '../services/roomManager.js'
import type { Device, SignalingMessage } from '../../types.js'

let io: Server

export function initializeSocket(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  })

  const deviceManager = new DeviceManager()
  const roomManager = new RoomManager()

  io.on('connection', (socket: Socket) => {
    console.log(`📱 Device connected: ${socket.id}`)

    // 기기 등록
    socket.on('device:register', (deviceInfo: Omit<Device, 'id'>) => {
      const device: Device = {
        id: socket.id,
        ...deviceInfo,
      }
      deviceManager.addDevice(device)
      
      // 모든 클라이언트에게 새 기기 알림
      socket.broadcast.emit('device:joined', device)
      
      // 현재 접속한 기기에게 기존 기기 목록 전송
      socket.emit('devices:update', deviceManager.getDevices())
      
      console.log(`   Registered as: ${device.name} (${device.type})`)
    })

    // Room 생성
    socket.on('room:create', ({ roomId, targetDeviceId }: { roomId: string; targetDeviceId: string }) => {
      roomManager.createRoom(roomId, socket.id, targetDeviceId)
      socket.join(roomId)
      
      // 대상 기기에게 초대 전송
      io.to(targetDeviceId).emit('room:invite', { 
        roomId, 
        from: deviceManager.getDevice(socket.id) 
      })
      
      console.log(`   Room created: ${roomId}`)
    })

    // Room 참가
    socket.on('room:join', ({ roomId }: { roomId: string }) => {
      const room = roomManager.getRoom(roomId)
      if (room) {
        roomManager.joinRoom(roomId, socket.id)
        socket.join(roomId)
        
        // Room의 다른 참가자에게 알림
        socket.to(roomId).emit('room:user-joined', {
          userId: socket.id,
          device: deviceManager.getDevice(socket.id),
        })
        
        console.log(`   Joined room: ${roomId}`)
      }
    })

    // Room 나가기
    socket.on('room:leave', ({ roomId }: { roomId: string }) => {
      socket.leave(roomId)
      roomManager.leaveRoom(roomId, socket.id)
      
      socket.to(roomId).emit('room:user-left', { userId: socket.id })
      
      console.log(`   Left room: ${roomId}`)
    })

    // WebRTC Signaling
    socket.on('signaling', (message: SignalingMessage) => {
      // Room의 다른 참가자에게 시그널링 메시지 전달
      socket.to(message.roomId).emit('signaling', {
        ...message,
        from: socket.id,
      })
    })

    // 연결 해제
    socket.on('disconnect', () => {
      const device = deviceManager.getDevice(socket.id)
      deviceManager.removeDevice(socket.id)
      roomManager.removeDeviceFromAllRooms(socket.id)
      
      // 다른 클라이언트에게 기기 나감 알림
      socket.broadcast.emit('device:left', socket.id)
      
      console.log(`📴 Device disconnected: ${device?.name || socket.id}`)
    })
  })

  console.log('🔌 Socket.IO initialized')
}
