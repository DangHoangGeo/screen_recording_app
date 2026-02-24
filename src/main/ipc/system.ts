import { ipcMain, systemPreferences, app, shell } from 'electron'

export function registerSystemHandlers(): void {
  ipcMain.handle('system:checkPermissions', async () => {
    const screenStatus = systemPreferences.getMediaAccessStatus('screen')
    const cameraStatus = systemPreferences.getMediaAccessStatus('camera')
    const micStatus = systemPreferences.getMediaAccessStatus('microphone')

    return {
      screen: screenStatus,
      camera: cameraStatus,
      microphone: micStatus
    }
  })

  ipcMain.handle('system:requestCameraPermission', async () => {
    return systemPreferences.askForMediaAccess('camera')
  })

  ipcMain.handle('system:requestMicPermission', async () => {
    return systemPreferences.askForMediaAccess('microphone')
  })

  ipcMain.handle('system:getVersion', () => app.getVersion())

  ipcMain.handle('system:openScreenPrivacy', () => {
    return shell.openExternal(
      'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'
    )
  })
}
