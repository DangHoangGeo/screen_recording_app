/// <reference types="vite/client" />

interface ElectronAPI {
  capture: {
    getSources(): Promise<import('./stores/captureStore').DesktopSource[]>
    getAudioSources(): Promise<MediaDeviceInfo[]>
  }
  recording: {
    saveTmp(buffer: ArrayBuffer): Promise<string>
    getTmpPath(): Promise<string | null>
    initChunkStream(): Promise<string>
    appendChunk(buffer: ArrayBuffer): Promise<void>
    finalizeChunkStream(): Promise<string>
  }
  export: {
    process(
      tmpPath: string,
      opts: { quality: string; fps: number; trimStartMs?: number; trimEndMs?: number }
    ): Promise<string>
    onProgress(cb: (pct: number) => void): () => void
    save(sourcePath: string): Promise<string | null>
    openFile(filePath: string): Promise<string>
    showInFinder(filePath: string): Promise<void>
  }
  system: {
    checkPermissions(): Promise<{ screen: string; camera: string; microphone: string }>
    requestCameraPermission(): Promise<boolean>
    requestMicPermission(): Promise<boolean>
    getVersion(): Promise<string>
    openScreenPrivacy(): Promise<void>
  }
  tray: {
    setRecording(isRecording: boolean): Promise<void>
    onToggleRecording(cb: () => void): () => void
  }
}

declare interface Window {
  electronAPI: ElectronAPI
}
