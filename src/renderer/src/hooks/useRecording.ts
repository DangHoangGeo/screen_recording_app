import { useCallback, useRef } from 'react'
import { useRecordingStore } from '../stores/recordingStore'
import { useSettingsStore } from '../stores/settingsStore'
import { recordingAPI, trayAPI } from '../lib/ipc'
import { useAudioMixer } from './useAudioMixer'
import { useAnnotationStore } from '../stores/annotationStore'

export function useRecording() {
  const recorderRef = useRef<MediaRecorder | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startTimestampRef = useRef<number>(0)
  const totalPausedMsRef = useRef<number>(0)
  const pauseStartedAtRef = useRef<number | null>(null)
  const finalStreamRef = useRef<MediaStream | null>(null)
  const trackListenersRef = useRef<Array<() => void>>([])
  const healthTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const stoppingRef = useRef(false)
  const chunkStreamInitRef = useRef(false)

  const {
    setStatus,
    setElapsedMs,
    setTmpRecordingPath,
    setExportedPath,
    setExportProgress,
    setExportError
  } = useRecordingStore()
  const { quality } = useSettingsStore()
  const { createMixedAudioStream, destroy: destroyAudioMixer } = useAudioMixer()

  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      const now = Date.now()
      const pausedOffset = totalPausedMsRef.current
      setElapsedMs(now - startTimestampRef.current - pausedOffset)
    }, 250)
  }, [setElapsedMs])

  const removeTrackListeners = useCallback(() => {
    trackListenersRef.current.forEach((cleanup) => cleanup())
    trackListenersRef.current = []
  }, [])

  const stopHealthMonitor = useCallback(() => {
    if (healthTimerRef.current) {
      clearInterval(healthTimerRef.current)
      healthTimerRef.current = null
    }
  }, [])

  /** Emergency stop: finalizes whatever chunks are already on disk */
  const emergencyStop = useCallback(async (reason: string) => {
    if (stoppingRef.current) return
    stoppingRef.current = true

    console.warn('Emergency stop triggered:', reason)
    if (timerRef.current) clearInterval(timerRef.current)
    removeTrackListeners()
    stopHealthMonitor()

    try {
      const recorder = recorderRef.current
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop()
      }
    } catch {
      // recorder may already be dead
    }

    try {
      if (chunkStreamInitRef.current) {
        const tmpPath = await recordingAPI.finalizeChunkStream()
        chunkStreamInitRef.current = false
        setTmpRecordingPath(tmpPath)
        setExportError(`Recording stopped: ${reason}. Partial recording was saved.`)
        setStatus('ready')
      } else {
        setExportError(`Recording failed: ${reason}`)
        setStatus('done')
      }
    } catch {
      setExportError(`Recording failed: ${reason}`)
      setStatus('done')
    } finally {
      void trayAPI.setRecording(false)
      recorderRef.current = null
      finalStreamRef.current?.getTracks().forEach((track) => track.stop())
      finalStreamRef.current = null
      await destroyAudioMixer()
      stoppingRef.current = false
    }
  }, [removeTrackListeners, stopHealthMonitor, setTmpRecordingPath, setExportError, setStatus, destroyAudioMixer])

  const start = useCallback(
    async (compositeVideoStream: MediaStream, screenStreamForAudio?: MediaStream | null) => {
      stoppingRef.current = false
      useRecordingStore.getState().clearChapters()
      useAnnotationStore.getState().clearAll()
      setExportedPath(null)
      setTmpRecordingPath(null)
      setExportProgress(0)
      setExportError(null)

      // Initialize disk-based chunk stream
      await recordingAPI.initChunkStream()
      chunkStreamInitRef.current = true

      let finalStream = new MediaStream(compositeVideoStream.getVideoTracks())
      if (screenStreamForAudio) {
        try {
          const audioStream = await createMixedAudioStream(screenStreamForAudio)
          const audioTracks = audioStream.getAudioTracks()
          if (audioTracks.length > 0) {
            finalStream = new MediaStream([
              ...compositeVideoStream.getVideoTracks(),
              ...audioTracks
            ])
          }
        } catch (error) {
          console.warn('Audio mix failed, continuing with video only', error)
        }
      }
      finalStreamRef.current = finalStream

      // Attach track lifecycle listeners to detect unexpected stream ends
      removeTrackListeners()
      const tracks = finalStream.getTracks()
      for (const track of tracks) {
        const handler = () => {
          const status = useRecordingStore.getState().status
          if (status === 'recording' || status === 'paused') {
            void emergencyStop(`${track.kind} track ended unexpectedly`)
          }
        }
        track.addEventListener('ended', handler)
        trackListenersRef.current.push(() => track.removeEventListener('ended', handler))
      }

      const baseOptions: MediaRecorderOptions = {
        videoBitsPerSecond:
          quality === 'lossless' ? 80_000_000 : quality === 'high' ? 40_000_000 : 20_000_000
      }
      const recorder = createMediaRecorder(finalStream, baseOptions)

      // Stream chunks directly to disk instead of accumulating in memory
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          void e.data.arrayBuffer().then((buf) => {
            recordingAPI.appendChunk(buf).catch((err) => {
              console.error('Failed to write chunk to disk', err)
            })
          })
        }
      }
      recorder.onerror = () => {
        void emergencyStop('MediaRecorder encountered an error')
      }

      recorder.start(1000) // collect chunks every second
      recorderRef.current = recorder

      // Health monitor: periodically check recorder and tracks are alive
      stopHealthMonitor()
      healthTimerRef.current = setInterval(() => {
        const rec = recorderRef.current
        if (!rec) return
        if (rec.state === 'inactive') {
          void emergencyStop('MediaRecorder became inactive')
          return
        }
        const videoTracks = finalStreamRef.current?.getVideoTracks() ?? []
        const allDead = videoTracks.length > 0 && videoTracks.every((t) => t.readyState === 'ended')
        if (allDead) {
          void emergencyStop('All video tracks ended')
        }
      }, 2000)

      startTimestampRef.current = Date.now()
      totalPausedMsRef.current = 0
      pauseStartedAtRef.current = null
      setElapsedMs(0)
      startTimer()

      setStatus('recording')
      void trayAPI.setRecording(true)
    },
    [
      setStatus,
      setElapsedMs,
      quality,
      createMixedAudioStream,
      setExportedPath,
      setExportProgress,
      setExportError,
      startTimer,
      emergencyStop,
      removeTrackListeners,
      stopHealthMonitor
    ]
  )

  const pause = useCallback(() => {
    recorderRef.current?.pause()
    if (timerRef.current) clearInterval(timerRef.current)
    pauseStartedAtRef.current = Date.now()
    setStatus('paused')
    void trayAPI.setRecording(true)
  }, [setStatus])

  const resume = useCallback(() => {
    recorderRef.current?.resume()
    if (pauseStartedAtRef.current) {
      totalPausedMsRef.current += Date.now() - pauseStartedAtRef.current
      pauseStartedAtRef.current = null
    }
    startTimer()
    setStatus('recording')
    void trayAPI.setRecording(true)
  }, [setStatus, startTimer])

  const stop = useCallback(async () => {
    if (stoppingRef.current) return
    stoppingRef.current = true

    if (timerRef.current) clearInterval(timerRef.current)
    removeTrackListeners()
    stopHealthMonitor()
    setStatus('processing')
    void trayAPI.setRecording(false)
    setExportProgress(0)
    setExportError(null)

    try {
      // Stop recorder with a timeout to prevent hanging forever
      await new Promise<void>((resolve) => {
        if (!recorderRef.current) return resolve()
        const timeout = setTimeout(() => {
          console.warn('MediaRecorder.onstop did not fire within 5s, forcing stop')
          resolve()
        }, 5000)
        recorderRef.current.onstop = () => {
          clearTimeout(timeout)
          resolve()
        }
        try {
          recorderRef.current.stop()
        } catch {
          clearTimeout(timeout)
          resolve()
        }
      })

      // Finalize the disk-based chunk stream
      if (chunkStreamInitRef.current) {
        const tmpPath = await recordingAPI.finalizeChunkStream()
        chunkStreamInitRef.current = false
        setTmpRecordingPath(tmpPath)
      }
      setStatus('ready')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to process recording'
      setExportError(message)
      setStatus('done')
    } finally {
      void trayAPI.setRecording(false)
      recorderRef.current = null
      finalStreamRef.current?.getTracks().forEach((track) => track.stop())
      finalStreamRef.current = null
      await destroyAudioMixer()
      stoppingRef.current = false
    }
  }, [
    destroyAudioMixer,
    removeTrackListeners,
    stopHealthMonitor,
    setTmpRecordingPath,
    setExportError,
    setExportProgress,
    setExportedPath,
    setStatus
  ])

  return { start, pause, resume, stop }
}

function createMediaRecorder(stream: MediaStream, baseOptions: MediaRecorderOptions) {
  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/webm'
  ]

  for (const mimeType of mimeCandidates) {
    if (!MediaRecorder.isTypeSupported(mimeType)) continue
    try {
      return new MediaRecorder(stream, { ...baseOptions, mimeType })
    } catch {
      // Try the next candidate.
    }
  }

  return new MediaRecorder(stream, baseOptions)
}
