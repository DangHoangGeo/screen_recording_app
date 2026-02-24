import { create } from 'zustand'

export type RecordingStatus =
  | 'idle'
  | 'countdown'
  | 'recording'
  | 'paused'
  | 'ready'
  | 'processing'
  | 'done'

export interface Chapter {
  timestampMs: number
  label: string
}

interface RecordingState {
  status: RecordingStatus
  elapsedMs: number
  countdown: number          // 3 → 2 → 1
  tmpRecordingPath: string | null
  exportedPath: string | null
  exportProgress: number
  exportError: string | null
  chapters: Chapter[]
  chunks: Blob[]

  setStatus: (status: RecordingStatus) => void
  setElapsedMs: (ms: number) => void
  setCountdown: (n: number) => void
  setTmpRecordingPath: (path: string | null) => void
  addChunk: (chunk: Blob) => void
  clearChunks: () => void
  setExportedPath: (path: string | null) => void
  setExportProgress: (progress: number) => void
  setExportError: (message: string | null) => void
  addChapter: (chapter: Chapter) => void
  clearChapters: () => void
  reset: () => void
}

export const useRecordingStore = create<RecordingState>((set) => ({
  status: 'idle',
  elapsedMs: 0,
  countdown: 3,
  tmpRecordingPath: null,
  exportedPath: null,
  exportProgress: 0,
  exportError: null,
  chapters: [],
  chunks: [],

  setStatus: (status) => set({ status }),
  setElapsedMs: (ms) => set({ elapsedMs: ms }),
  setCountdown: (n) => set({ countdown: n }),
  setTmpRecordingPath: (tmpRecordingPath) => set({ tmpRecordingPath }),
  addChunk: (chunk) => set((s) => ({ chunks: [...s.chunks, chunk] })),
  clearChunks: () => set({ chunks: [] }),
  setExportedPath: (path) => set({ exportedPath: path }),
  setExportProgress: (exportProgress) => set({ exportProgress }),
  setExportError: (exportError) => set({ exportError }),
  addChapter: (chapter) => set((s) => ({ chapters: [...s.chapters, chapter] })),
  clearChapters: () => set({ chapters: [] }),
  reset: () =>
    set({
      status: 'idle',
      elapsedMs: 0,
      countdown: 3,
      tmpRecordingPath: null,
      exportedPath: null,
      exportProgress: 0,
      exportError: null,
      chapters: [],
      chunks: []
    })
}))
