import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type WebcamStyle = 'phone' | 'circle' | 'minimal' | 'hidden'

interface LayoutState {
  webcamStyle: WebcamStyle
  webcamWidth: number        // px width of the right webcam pane
  webcamHeightScale: number  // 1 = default portrait height, <1 shorter
  webcamBorderWidth: number  // px in preview; scaled in export compositor
  webcamBorderColor: string
  showSourcePanel: boolean   // source picker modal open

  setWebcamStyle: (style: WebcamStyle) => void
  setWebcamWidth: (w: number) => void
  setWebcamHeightScale: (scale: number) => void
  setWebcamBorderWidth: (w: number) => void
  setWebcamBorderColor: (color: string) => void
  setShowSourcePanel: (open: boolean) => void
}

export const useLayoutStore = create<LayoutState>()(
  persist(
    (set) => ({
      webcamStyle: 'minimal',
      webcamWidth: 200,
      webcamHeightScale: 0.9,
      webcamBorderWidth: 2,
      webcamBorderColor: '#ffffff',
      showSourcePanel: false,

      setWebcamStyle: (style) => set({ webcamStyle: style }),
      setWebcamWidth: (w) => set({ webcamWidth: w }),
      setWebcamHeightScale: (webcamHeightScale) => set({ webcamHeightScale }),
      setWebcamBorderWidth: (webcamBorderWidth) => set({ webcamBorderWidth }),
      setWebcamBorderColor: (webcamBorderColor) => set({ webcamBorderColor }),
      setShowSourcePanel: (open) => set({ showSourcePanel: open })
    }),
    { name: 'layout-prefs' }
  )
)
