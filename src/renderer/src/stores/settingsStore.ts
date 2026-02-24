import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Quality = 'lossless' | 'high' | 'balanced'
type FPS = 24 | 30 | 60
export type VideoFrameTheme = 'dark' | 'light'

interface SettingsState {
  quality: Quality
  fps: FPS
  micEnabled: boolean
  systemAudioEnabled: boolean
  countdownEnabled: boolean
  videoFrameTheme: VideoFrameTheme
  selectedMicId: string | null
  selectedCamId: string | null

  setQuality: (q: Quality) => void
  setFPS: (fps: FPS) => void
  setMicEnabled: (v: boolean) => void
  setSystemAudioEnabled: (v: boolean) => void
  setCountdownEnabled: (v: boolean) => void
  setVideoFrameTheme: (theme: VideoFrameTheme) => void
  setSelectedMicId: (id: string | null) => void
  setSelectedCamId: (id: string | null) => void
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      quality: 'high',
      fps: 60,
      micEnabled: true,
      systemAudioEnabled: true,
      countdownEnabled: true,
      videoFrameTheme: 'dark',
      selectedMicId: null,
      selectedCamId: null,

      setQuality: (quality) => set({ quality }),
      setFPS: (fps) => set({ fps }),
      setMicEnabled: (micEnabled) => set({ micEnabled }),
      setSystemAudioEnabled: (systemAudioEnabled) => set({ systemAudioEnabled }),
      setCountdownEnabled: (countdownEnabled) => set({ countdownEnabled }),
      setVideoFrameTheme: (videoFrameTheme) => set({ videoFrameTheme }),
      setSelectedMicId: (selectedMicId) => set({ selectedMicId }),
      setSelectedCamId: (selectedCamId) => set({ selectedCamId })
    }),
    { name: 'app-settings' }
  )
)
