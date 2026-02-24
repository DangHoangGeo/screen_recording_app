import { useCallback } from 'react'
import { useCaptureStore } from '../stores/captureStore'

export function useWebcam() {
  const { setWebcamStream } = useCaptureStore()

  const startWebcam = useCallback(
    async (deviceId?: string | null) => {
      useCaptureStore.getState().webcamStream?.getTracks().forEach((t) => t.stop())

      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId } } : true,
        audio: false
      })

      setWebcamStream(stream)
      return stream
    },
    [setWebcamStream]
  )

  const stopWebcam = useCallback(() => {
    useCaptureStore.getState().webcamStream?.getTracks().forEach((t) => t.stop())
    setWebcamStream(null)
  }, [setWebcamStream])

  return { startWebcam, stopWebcam }
}
