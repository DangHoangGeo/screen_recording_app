import { useCallback } from 'react'
import { useCaptureStore, type DesktopSource } from '../stores/captureStore'
import { captureAPI } from '../lib/ipc'
import { useSettingsStore } from '../stores/settingsStore'

export function useScreenCapture() {
  const { setScreenStream, setSelectedSource, setSources } = useCaptureStore()

  const fetchSources = useCallback(async () => {
    const sources = await captureAPI.getSources()
    setSources(sources)
    return sources
  }, [setSources])

  const selectSource = useCallback(
    async (source: DesktopSource) => {
      // Keep the current stream alive until the replacement stream is ready
      // so the preview can crossfade instead of flashing to black.
      const previousStream = useCaptureStore.getState().screenStream

      const systemAudioEnabled = useSettingsStore.getState().systemAudioEnabled

      let stream: MediaStream

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: systemAudioEnabled
            ? ({
                // @ts-ignore — Electron-specific constraint
                mandatory: {
                  chromeMediaSource: 'desktop',
                  chromeMediaSourceId: source.id
                }
              } as MediaTrackConstraints)
            : false,
          video: {
            cursor: 'always',
            // @ts-ignore — Electron-specific constraint
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: source.id
            }
          }
        })
      } catch (error) {
        if (!systemAudioEnabled) throw error
        // Some sources/macOS setups reject desktop audio. Retry video-only.
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            cursor: 'always',
            // @ts-ignore — Electron-specific constraint
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: source.id
            }
          }
        })
      }

      if (systemAudioEnabled && stream.getAudioTracks().length === 0) {
        console.warn(
          'Desktop source captured without system audio track. This is common on macOS/window capture; microphone audio can still be recorded.'
        )
      }

      setSelectedSource(source)
      setScreenStream(stream)
      previousStream?.getTracks().forEach((t) => t.stop())
      return stream
    },
    [setSelectedSource, setScreenStream]
  )

  const stopCapture = useCallback(() => {
    useCaptureStore.getState().screenStream?.getTracks().forEach((t) => t.stop())
    setScreenStream(null)
    setSelectedSource(null)
  }, [setScreenStream, setSelectedSource])

  return { fetchSources, selectSource, stopCapture }
}
