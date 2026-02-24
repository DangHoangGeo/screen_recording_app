import { Tray, Menu, nativeImage, app, ipcMain, BrowserWindow } from 'electron'
import { existsSync } from 'fs'
import { join } from 'path'

let tray: Tray | null = null

export function createTray(win: BrowserWindow) {
  if (tray) return tray

  const iconPath = app.isPackaged
    ? join(process.resourcesPath, 'tray-icon.png')
    : join(app.getAppPath(), 'resources', 'tray-icon.png')

  const baseIcon = existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath)
    : nativeImage.createEmpty()

  tray = new Tray(baseIcon.isEmpty() ? nativeImage.createEmpty() : baseIcon.resize({ width: 16, height: 16 }))
  tray.setToolTip('ScreenCast Studio')

  const updateMenu = (isRecording: boolean) => {
    tray?.setContextMenu(
      Menu.buildFromTemplate([
        { label: isRecording ? '● Recording' : 'ScreenCast Studio', enabled: false },
        { type: 'separator' },
        {
          label: isRecording ? 'Stop Recording' : 'Start Recording',
          click: () => win.webContents.send('tray:toggleRecording')
        },
        { type: 'separator' },
        { label: 'Show App', click: () => win.show() },
        { label: 'Quit', click: () => app.quit() }
      ])
    )
  }

  updateMenu(false)

  ipcMain.removeHandler?.('tray:setRecording')
  ipcMain.handle('tray:setRecording', (_e, isRecording: boolean) => {
    tray?.setTitle(isRecording ? '⏺' : '')
    updateMenu(isRecording)
  })

  return tray
}
