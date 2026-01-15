import type { Device } from '../../types.js'

export class DeviceManager {
  private devices: Map<string, Device> = new Map()

  addDevice(device: Device): void {
    this.devices.set(device.id, device)
  }

  removeDevice(deviceId: string): void {
    this.devices.delete(deviceId)
  }

  getDevice(deviceId: string): Device | undefined {
    return this.devices.get(deviceId)
  }

  getDevices(): Device[] {
    return Array.from(this.devices.values())
  }

  getDeviceCount(): number {
    return this.devices.size
  }

  // 같은 네트워크의 기기만 필터링 (향후 구현)
  getDevicesByNetwork(_networkId: string): Device[] {
    // TODO: 네트워크 ID 기반 필터링 구현
    return this.getDevices()
  }
}
