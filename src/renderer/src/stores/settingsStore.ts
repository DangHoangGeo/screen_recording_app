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
  videoGradientStart: string
  videoGradientEnd: string
  selectedMicId: string | null
  selectedCamId: string | null

  setQuality: (q: Quality) => void
  setFPS: (fps: FPS) => void
  setMicEnabled: (v: boolean) => void
  setSystemAudioEnabled: (v: boolean) => void
  setCountdownEnabled: (v: boolean) => void
  setVideoFrameTheme: (theme: VideoFrameTheme) => void
  setVideoGradientStart: (color: string) => void
  setVideoGradientEnd: (color: string) => void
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
      videoGradientStart: '#1b2540',
      videoGradientEnd: '#0b0e15',
      selectedMicId: null,
      selectedCamId: null,

      setQuality: (quality) => set({ quality }),
      setFPS: (fps) => set({ fps }),
      setMicEnabled: (micEnabled) => set({ micEnabled }),
      setSystemAudioEnabled: (systemAudioEnabled) => set({ systemAudioEnabled }),
      setCountdownEnabled: (countdownEnabled) => set({ countdownEnabled }),
      setVideoFrameTheme: (videoFrameTheme) => set({ videoFrameTheme }),
      setVideoGradientStart: (videoGradientStart) => set({ videoGradientStart }),
      setVideoGradientEnd: (videoGradientEnd) => set({ videoGradientEnd }),
      setSelectedMicId: (selectedMicId) => set({ selectedMicId }),
      setSelectedCamId: (selectedCamId) => set({ selectedCamId })
    }),
    { name: 'app-settings' }
  )
)
