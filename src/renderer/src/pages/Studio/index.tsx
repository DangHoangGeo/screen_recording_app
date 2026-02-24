import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Toolbar } from '../../components/studio/Toolbar'
import { PreviewStage } from '../../components/studio/PreviewStage'
import { WebcamOverlay } from '../../components/studio/WebcamOverlay'
import { StatusBar } from '../../components/studio/StatusBar'
import { SourcePicker } from '../../components/studio/SourcePicker'
import { useLayoutStore } from '../../stores/layoutStore'
import { useRecordingStore } from '../../stores/recordingStore'
import { useCaptureStore } from '../../stores/captureStore'
import { useSettingsStore } from '../../stores/settingsStore'
import { useWebcam } from '../../hooks/useWebcam'
import { useRecording } from '../../hooks/useRecording'
import { useCompositor } from '../../hooks/useCompositor'
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts'
import { trayAPI } from '../../lib/ipc'

interface StudioPageProps {
  onOpenSettings: () => void
  onOpenExport: () => void
}

export function StudioPage({ onOpenSettings, onOpenExport }: StudioPageProps) {
  const { showSourcePanel, setShowSourcePanel, webcamWidth, setWebcamWidth, webcamStyle } = useLayoutStore()
  const { status, countdown, setStatus, setCountdown } = useRecordingStore()
  const { screenStream, webcamStream } = useCaptureStore()
  const { countdownEnabled, selectedCamId } = useSettingsStore()
  const { startWebcam } = useWebcam()
  const { start, pause, resume, stop } = useRecording()
  const compositor = useCompositor()

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const screenVideoRef = useRef<HTMLVideoElement>(null)
  const webcamVideoRef = useRef<HTMLVideoElement>(null)
  const resizeStateRef = useRef<{ startX: number; startWidth: number } | null>(null)
  const [isResizing, setIsResizing] = useState(false)

  const handleRecord = useCallback(async () => {
    if (status !== 'idle' && status !== 'done') return
    if (!screenStream) return

    try {
      // Start webcam if not already running
      if (webcamStyle !== 'hidden' && !webcamStream) {
        try {
          await startWebcam(selectedCamId)
        } catch (error) {
          console.warn('Webcam failed to start, continuing without webcam', error)
        }
      }

      if (countdownEnabled) {
        setStatus('countdown')
        for (let i = 3; i >= 1; i--) {
          setCountdown(i)
          await new Promise((r) => setTimeout(r, 1000))
        }
      }

      const screenVideo = screenVideoRef.current
      const canvas = canvasRef.current
      if (!screenVideo || !canvas) {
        setStatus('idle')
        return
      }

      const screenReady = await waitForVideoReady(screenVideo, 4000)
      if (!screenReady) {
        throw new Error('Screen preview was not ready in time')
      }

      let webcamVideo: HTMLVideoElement | null = null
      if (
        webcamStyle !== 'hidden' &&
        webcamVideoRef.current &&
        (webcamVideoRef.current.srcObject || webcamStream)
      ) {
        webcamVideo = webcamVideoRef.current
        const webcamReady = await waitForVideoReady(webcamVideo, 1500)
        if (!webcamReady) {
          console.warn('Webcam preview not ready in time, recording screen only')
          webcamVideo = null
        }
      }

      const compositeStream = compositor.start({
        canvas,
        screenVideo,
        webcamVideo
      })

      await start(compositeStream, screenStream)
    } catch (error) {
      console.error('Failed to start recording', error)
      compositor.stop()
      setStatus('idle')
    }
  }, [
    status,
    screenStream,
    webcamStream,
    webcamStyle,
    selectedCamId,
    startWebcam,
    countdownEnabled,
    setStatus,
    setCountdown,
    compositor,
    start
  ])

  const handleStop = useCallback(async () => {
    await stop()
    onOpenExport()
    compositor.stop()
  }, [compositor, onOpenExport, stop])

  const handleResizeStart = useCallback((e: ReactMouseEvent<HTMLDivElement>) => {
    resizeStateRef.current = { startX: e.clientX, startWidth: webcamWidth }
    setIsResizing(true)
    e.preventDefault()
  }, [webcamWidth])

  useEffect(() => {
    if (!isResizing) return

    const onMove = (e: MouseEvent) => {
      const state = resizeStateRef.current
      if (!state) return
      const delta = state.startX - e.clientX
      const nextWidth = Math.min(360, Math.max(160, state.startWidth + delta))
      setWebcamWidth(nextWidth)
    }
    const onUp = () => {
      setIsResizing(false)
      resizeStateRef.current = null
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [isResizing, setWebcamWidth])

  useEffect(() => {
    const unsubscribe = trayAPI.onToggleRecording(() => {
      const current = useRecordingStore.getState().status
      if (current === 'recording' || current === 'paused') {
        void handleStop()
        return
      }
      if (current === 'idle' || current === 'done') {
        void handleRecord()
      }
    })
    return unsubscribe
  }, [handleRecord, handleStop])

  useEffect(() => {
    void trayAPI.setRecording(status === 'recording' || status === 'paused')
  }, [status])

  useKeyboardShortcuts({
    status,
    onRecord: () => {
      void handleRecord()
    },
    onPause: pause,
    onResume: resume,
    onStop: () => {
      void handleStop()
    },
    onOpenSettings: () => {
      if (status === 'idle') onOpenSettings()
    }
  })

  return (
    <div className="relative flex h-screen w-screen flex-col bg-[var(--color-surface-0)] select-none">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-20 left-10 h-56 w-56 rounded-full bg-[var(--color-brand)]/10 blur-3xl" />
        <div className="absolute right-8 top-14 h-48 w-48 rounded-full bg-[var(--color-brand-warm)]/12 blur-3xl" />
      </div>

      <Toolbar
        onOpenSourcePicker={() => setShowSourcePanel(true)}
        onOpenSettings={onOpenSettings}
        onRecord={handleRecord}
        onPause={pause}
        onResume={resume}
        onStop={handleStop}
      />

      {/* Main content area */}
      <div className="relative flex flex-1 overflow-hidden px-3 pb-3">
        <PreviewStage
          ref={screenVideoRef}
          onOpenSourcePicker={() => setShowSourcePanel(true)}
        />

        <div
          className="relative w-2 shrink-0 cursor-col-resize bg-transparent transition-colors"
          onMouseDown={handleResizeStart}
        >
          <div className="absolute inset-y-0 -inset-x-2" />
          <div className="absolute inset-y-6 left-1/2 w-px -translate-x-1/2 rounded-full bg-[var(--color-border)]" />
        </div>

        {/* Right webcam pane */}
        <div style={{ width: webcamWidth }} className="shrink-0">
          <WebcamOverlay ref={webcamVideoRef} />
        </div>
      </div>

      <StatusBar />

      {/* Countdown overlay */}
      <AnimatePresence>
        {status === 'countdown' && (
          <motion.div
            key="countdown"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-50"
          >
            <AnimatePresence mode="wait">
              <motion.span
                key={countdown}
                initial={{ scale: 1.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.5, opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="text-9xl font-bold text-white drop-shadow-2xl tabular-nums"
              >
                {countdown}
              </motion.span>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden composite canvas (used for encoding) */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Source Picker modal */}
      <SourcePicker open={showSourcePanel} onClose={() => setShowSourcePanel(false)} />
    </div>
  )
}

async function waitForVideoReady(video: HTMLVideoElement, timeoutMs = 3000): Promise<boolean> {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) return true
  if (!video.srcObject && !video.currentSrc) return false

  try {
    await video.play().catch(() => undefined)
  } catch {
    // ignore autoplay/play race
  }

  return new Promise<boolean>((resolve) => {
    const timeout = window.setTimeout(() => {
      cleanup()
      resolve(video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0)
    }, timeoutMs)

    const onReady = () => {
      cleanup()
      resolve(true)
    }
    const onError = () => {
      cleanup()
      resolve(false)
    }
    const cleanup = () => {
      window.clearTimeout(timeout)
      video.removeEventListener('loadedmetadata', onReady)
      video.removeEventListener('canplay', onReady)
      video.removeEventListener('playing', onReady)
      video.removeEventListener('error', onError)
    }

    video.addEventListener('loadedmetadata', onReady, { once: true })
    video.addEventListener('canplay', onReady, { once: true })
    video.addEventListener('playing', onReady, { once: true })
    video.addEventListener('error', onError, { once: true })
  })
}
