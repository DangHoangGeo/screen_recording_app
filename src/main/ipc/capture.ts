import { ipcMain, desktopCapturer } from 'electron'

export function registerCaptureHandlers(): void {
  ipcMain.handle('capture:getSources', async () => {
    const sources = await desktopCapturer.getSources({
      types: ['window', 'screen'],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: true
    })

    return sources.map((source) => ({
      id: source.id,
      name: source.name,
      thumbnail: source.thumbnail.toDataURL(),
      appIcon: source.appIcon?.toDataURL() ?? null,
      display_id: source.display_id
    }))
  })

  ipcMain.handle('capture:getAudioSources', async () => {
    // Returns system audio devices via navigator — handled renderer-side
    // This handler is a placeholder for future enhancements
    return []
  })
}
