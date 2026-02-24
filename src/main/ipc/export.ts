import { ipcMain, dialog, BrowserWindow, shell } from 'electron'
import { FFmpegService } from '../services/ffmpeg'

const ffmpeg = new FFmpegService()

export function registerExportHandlers(): void {
  ipcMain.handle(
    'export:process',
    async (
      event,
      tmpPath: string,
      opts: { quality: string; fps: number; trimStartMs?: number; trimEndMs?: number }
    ) => {
      const outputPath = tmpPath.replace('.webm', '.mp4')

      await ffmpeg.encode(tmpPath, outputPath, opts, (progress) => {
        event.sender.send('export:progress', progress)
      })

      return outputPath
    }
  )

  ipcMain.handle('export:save', async (_event, sourcePath: string) => {
    const win = BrowserWindow.getFocusedWindow()
    const { filePath, canceled } = await dialog.showSaveDialog(win!, {
      defaultPath: `screencast-${new Date().toISOString().slice(0, 10)}.mp4`,
      filters: [{ name: 'Video', extensions: ['mp4'] }]
    })

    if (canceled || !filePath) return null

    const { copyFile } = await import('fs/promises')
    await copyFile(sourcePath, filePath)
    return filePath
  })

  ipcMain.handle('export:openFile', (_event, filePath: string) => {
    return shell.openPath(filePath)
  })

  ipcMain.handle('export:showInFinder', (_event, filePath: string) => {
    shell.showItemInFolder(filePath)
  })
}
