import { ipcMain } from 'electron'
import { join } from 'path'
import { app } from 'electron'
import { writeFile, appendFile } from 'fs/promises'

let currentTmpPath: string | null = null
let streamingTmpPath: string | null = null

export function registerRecordingHandlers(): void {
  ipcMain.handle('recording:saveTmp', async (_event, buffer: ArrayBuffer) => {
    const tmpDir = app.getPath('temp')
    const tmpPath = join(tmpDir, `screencast-${Date.now()}.webm`)
    await writeFile(tmpPath, Buffer.from(buffer))
    currentTmpPath = tmpPath
    return tmpPath
  })

  ipcMain.handle('recording:getTmpPath', () => currentTmpPath)

  // Streaming chunk support: init creates the file, append adds chunks incrementally
  ipcMain.handle('recording:initChunkStream', async () => {
    const tmpDir = app.getPath('temp')
    streamingTmpPath = join(tmpDir, `screencast-${Date.now()}.webm`)
    await writeFile(streamingTmpPath, Buffer.alloc(0))
    return streamingTmpPath
  })

  ipcMain.handle('recording:appendChunk', async (_event, buffer: ArrayBuffer) => {
    if (!streamingTmpPath) throw new Error('No active chunk stream')
    await appendFile(streamingTmpPath, Buffer.from(buffer))
  })

  ipcMain.handle('recording:finalizeChunkStream', () => {
    if (!streamingTmpPath) throw new Error('No active chunk stream')
    currentTmpPath = streamingTmpPath
    const path = streamingTmpPath
    streamingTmpPath = null
    return path
  })
}
