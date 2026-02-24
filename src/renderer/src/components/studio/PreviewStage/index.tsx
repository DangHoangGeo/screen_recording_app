import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Monitor } from 'lucide-react'
import { useCaptureStore } from '../../../stores/captureStore'
import { AnnotationLayer } from '../AnnotationLayer'

interface PreviewStageProps {
  onOpenSourcePicker: () => void
}

export const PreviewStage = forwardRef<HTMLVideoElement, PreviewStageProps>(function PreviewStage(
  { onOpenSourcePicker },
  ref
) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [transitionOverlay, setTransitionOverlay] = useState<string | null>(null)
  const [isVideoReady, setIsVideoReady] = useState(false)
  const { screenStream, selectedSource } = useCaptureStore()

  useImperativeHandle(ref, () => videoRef.current as HTMLVideoElement, [screenStream])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (screenStream) {
      const currentStream = video.srcObject as MediaStream | null
      if (currentStream && currentStream !== screenStream) {
        const snapshot = captureVideoFrame(video)
        if (snapshot) setTransitionOverlay(snapshot)
      }
      setIsVideoReady(false)
    } else {
      setTransitionOverlay(null)
      setIsVideoReady(false)
    }

    video.srcObject = screenStream ?? null

    if (!screenStream) return

    const markReady = () => setIsVideoReady(true)
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
      setIsVideoReady(true)
    } else {
      video.addEventListener('loadeddata', markReady, { once: true })
      video.addEventListener('canplay', markReady, { once: true })
      video.addEventListener('playing', markReady, { once: true })
    }

    void video.play().catch(() => undefined)

    return () => {
      video.removeEventListener('loadeddata', markReady)
      video.removeEventListener('canplay', markReady)
      video.removeEventListener('playing', markReady)
    }
  }, [screenStream])

  useEffect(() => {
    if (!transitionOverlay || !isVideoReady) return
    const timer = window.setTimeout(() => setTransitionOverlay(null), 240)
    return () => window.clearTimeout(timer)
  }, [transitionOverlay, isVideoReady])

  if (!screenStream) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-6 bg-[var(--color-surface-0)]">
        <div className="mx-3 flex max-w-sm flex-col items-center gap-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-1)]/90 p-8 text-center shadow-[0_24px_80px_rgba(44,63,96,0.12)] backdrop-blur-xl">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--color-brand)]/20 to-[var(--color-brand-warm)]/20">
            <Monitor size={28} className="text-[var(--color-text-muted)]" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[var(--color-text-primary)] mb-1">
              No source selected
            </h2>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Choose a window, browser tab, or your entire screen to start recording.
            </p>
          </div>
          <button
            onClick={onOpenSourcePicker}
            className="rounded-xl bg-[var(--color-brand)] px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[var(--color-brand)]/25 transition-all hover:brightness-105"
          >
            Choose Source
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex-1 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-black shadow-[0_20px_70px_rgba(20,26,44,0.18)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-white/8 to-transparent z-[1]" />
      <motion.video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        initial={false}
        animate={{
          opacity: isVideoReady ? 1 : 0.9,
          scale: isVideoReady ? 1 : 0.992,
          filter: isVideoReady ? 'blur(0px)' : 'blur(1.5px)'
        }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="w-full h-full object-contain"
      />
      <AnimatePresence>
        {transitionOverlay && (
          <motion.img
            key={transitionOverlay}
            src={transitionOverlay}
            alt=""
            aria-hidden
            initial={{ opacity: 1, scale: 1 }}
            animate={{
              opacity: isVideoReady ? 0 : 1,
              scale: isVideoReady ? 1.01 : 1,
              filter: isVideoReady ? 'blur(4px)' : 'blur(0px)'
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-contain"
          />
        )}
      </AnimatePresence>
      {selectedSource && (
        <div className="absolute bottom-3 left-3 z-[2] rounded-full border border-white/10 bg-black/55 px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-md">
          {selectedSource.name}
        </div>
      )}
      <AnnotationLayer />
    </div>
  )
})

function captureVideoFrame(video: HTMLVideoElement) {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0 || video.videoHeight === 0) {
    return null
  }

  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.75)
}
