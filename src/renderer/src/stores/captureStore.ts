import { create } from 'zustand'

export interface DesktopSource {
  id: string
  name: string
  thumbnail: string
  appIcon: string | null
  display_id: string
}

interface CaptureState {
  sources: DesktopSource[]
  selectedSource: DesktopSource | null
  screenStream: MediaStream | null
  webcamStream: MediaStream | null
  micStream: MediaStream | null

  setSources: (sources: DesktopSource[]) => void
  setSelectedSource: (source: DesktopSource | null) => void
  setScreenStream: (stream: MediaStream | null) => void
  setWebcamStream: (stream: MediaStream | null) => void
  setMicStream: (stream: MediaStream | null) => void
  clearAll: () => void
}

export const useCaptureStore = create<CaptureState>((set) => ({
  sources: [],
  selectedSource: null,
  screenStream: null,
  webcamStream: null,
  micStream: null,

  setSources: (sources) => set({ sources }),
  setSelectedSource: (source) => set({ selectedSource: source }),
  setScreenStream: (stream) => set({ screenStream: stream }),
  setWebcamStream: (stream) => set({ webcamStream: stream }),
  setMicStream: (stream) => set({ micStream: stream }),
  clearAll: () =>
    set({
      sources: [],
      selectedSource: null,
      screenStream: null,
      webcamStream: null,
      micStream: null
    })
}))
