import express from 'express'
import { createServer } from 'http'
import cors from 'cors'
import { initializeSocket } from './socket/socketHandler.js'

const PORT = process.env.PORT || 4000

const app = express()

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}))
app.use(express.json())

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// HTTP 서버 생성
const httpServer = createServer(app)

// Socket.IO 초기화
initializeSocket(httpServer)

// 서버 시작
httpServer.listen(PORT, () => {
  console.log(`🚀 CrossDrop Server running on port ${PORT}`)
  console.log(`   Health check: http://localhost:${PORT}/health`)
})
