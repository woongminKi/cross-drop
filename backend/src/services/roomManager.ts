interface Room {
  id: string
  creatorId: string
  participants: Set<string>
  createdAt: Date
}

export class RoomManager {
  private rooms: Map<string, Room> = new Map()

  createRoom(roomId: string, creatorId: string, targetDeviceId: string): Room {
    const room: Room = {
      id: roomId,
      creatorId,
      participants: new Set([creatorId, targetDeviceId]),
      createdAt: new Date(),
    }
    this.rooms.set(roomId, room)
    return room
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId)
  }

  joinRoom(roomId: string, deviceId: string): boolean {
    const room = this.rooms.get(roomId)
    if (room) {
      room.participants.add(deviceId)
      return true
    }
    return false
  }

  leaveRoom(roomId: string, deviceId: string): void {
    const room = this.rooms.get(roomId)
    if (room) {
      room.participants.delete(deviceId)
      // 참가자가 없으면 방 삭제
      if (room.participants.size === 0) {
        this.rooms.delete(roomId)
      }
    }
  }

  removeDeviceFromAllRooms(deviceId: string): void {
    for (const [roomId, room] of this.rooms) {
      room.participants.delete(deviceId)
      if (room.participants.size === 0) {
        this.rooms.delete(roomId)
      }
    }
  }

  getRoomParticipants(roomId: string): string[] {
    const room = this.rooms.get(roomId)
    return room ? Array.from(room.participants) : []
  }

  deleteRoom(roomId: string): void {
    this.rooms.delete(roomId)
  }

  // 오래된 방 정리 (1시간 이상)
  cleanupOldRooms(): void {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
    for (const [roomId, room] of this.rooms) {
      if (room.createdAt < oneHourAgo) {
        this.rooms.delete(roomId)
      }
    }
  }
}
