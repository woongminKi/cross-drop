import { create } from 'zustand'
import type { Device } from '@shared/types'

interface DeviceState {
  myDevice: Device | null
  nearbyDevices: Device[]
  setMyDevice: (device: Device) => void
  addNearbyDevice: (device: Device) => void
  removeNearbyDevice: (deviceId: string) => void
  setNearbyDevices: (devices: Device[]) => void
}

export const useDeviceStore = create<DeviceState>((set) => ({
  myDevice: null,
  nearbyDevices: [],
  
  setMyDevice: (device) => set({ myDevice: device }),
  
  addNearbyDevice: (device) => set((state) => ({
    nearbyDevices: state.nearbyDevices.some(d => d.id === device.id)
      ? state.nearbyDevices
      : [...state.nearbyDevices, device]
  })),
  
  removeNearbyDevice: (deviceId) => set((state) => ({
    nearbyDevices: state.nearbyDevices.filter(d => d.id !== deviceId)
  })),
  
  setNearbyDevices: (devices) => set({ nearbyDevices: devices }),
}))
