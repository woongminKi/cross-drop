# CrossDrop 백엔드 API 설계

## 1. API 엔드포인트

| Method | Path | 설명 |
|--------|------|------|
| POST | `/api/devices/register` | 기기 등록 및 세션 생성 |
| GET | `/api/devices/discover` | 네트워크 내 활성 기기 목록 조회 |
| POST | `/api/signal/offer` | WebRTC offer 전송 |
| POST | `/api/signal/answer` | WebRTC answer 응답 |
| POST | `/api/signal/ice` | ICE candidate 교환 |
| POST | `/api/transfer/request` | 파일 전송 요청 (수신자 승인 대기) |
| PATCH | `/api/transfer/:sessionId` | 전송 승인/거절/상태 업데이트 |

## 2. 데이터베이스 스키마

```prisma
model Device {
  id        String   @id @default(cuid())
  name      String
  platform  Platform
  ip        String
  port      Int
  lastSeen  DateTime @default(now())
  
  sentTransfers     TransferSession[] @relation("Sender")
  receivedTransfers TransferSession[] @relation("Receiver")
  
  @@index([ip, port])
}

enum Platform {
  ios
  android
  windows
  macos
}

model TransferSession {
  id         String        @id @default(cuid())
  senderId   String
  receiverId String
  status     TransferStatus @default(pending)
  progress   Int           @default(0)
  createdAt  DateTime      @default(now())
  updatedAt  DateTime      @updatedAt
  
  sender     Device        @relation("Sender", fields: [senderId], references: [id])
  receiver   Device        @relation("Receiver", fields: [receiverId], references: [id])
  files      FileMetadata[]
  
  @@index([senderId, receiverId])
}

enum TransferStatus {
  pending
  accepted
  transferring
  completed
  rejected
  failed
}

model FileMetadata {
  id        String   @id @default(cuid())
  sessionId String
  name      String
  size      BigInt
  mimeType  String
  checksum  String?
  
  session   TransferSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
}
```

## 3. 타입 정의

```typescript
// ===== 기기 관련 =====
interface RegisterDeviceRequest {
  name: string;
  platform: 'ios' | 'android' | 'windows' | 'macos';
  port: number;
}

interface DeviceResponse {
  id: string;
  name: string;
  platform: string;
  ip: string;
  port: number;
}

// ===== 시그널링 =====
interface SignalOfferRequest {
  targetDeviceId: string;
  sessionId: string;
  sdp: string;
}

interface SignalAnswerRequest {
  sessionId: string;
  sdp: string;
}

interface IceCandidateRequest {
  sessionId: string;
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
}

// ===== 전송 =====
interface TransferRequestBody {
  receiverId: string;
  files: {
    name: string;
    size: number;
    mimeType: string;
    checksum?: string;
  }[];
}

interface TransferResponse {
  id: string;
  senderId: string;
  receiverId: string;
  status: 'pending' | 'accepted' | 'transferring' | 'completed' | 'rejected' | 'failed';
  progress: number;
  files: {
    id: string;
    name: string;
    size: number;
    mimeType: string;
  }[];
}

interface UpdateTransferRequest {
  status?: 'accepted' | 'rejected' | 'completed' | 'failed';
  progress?: number;
}
```

---

> **참고**: CrossDrop은 P2P 앱이므로 중앙 서버는 **시그널링 서버** 역할만 수행합니다. 실제 파일 데이터는 WebRTC DataChannel로 직접 전송되며, 서버는 기기 발견과 연결 수립을 중개합니다. 소규모 배포 시 각 기기가 내장 HTTP 서버로 시그널링을 처리할 수도 있습니다.
