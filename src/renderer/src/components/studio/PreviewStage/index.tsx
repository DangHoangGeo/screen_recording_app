import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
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
  const { screenStream, selectedSource } = useCaptureStore()

  useImperativeHandle(ref, () => videoRef.current as HTMLVideoElement, [screenStream])

  useEffect(() => {
    if (!videoRef.current) return
    videoRef.current.srcObject = screenStream ?? null
  }, [screenStream])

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
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="w-full h-full object-contain"
      />
      {selectedSource && (
        <div className="absolute bottom-3 left-3 z-[2] rounded-full border border-white/10 bg-black/55 px-3 py-1.5 text-xs font-medium text-white/85 backdrop-blur-md">
          {selectedSource.name}
        </div>
      )}
      <AnnotationLayer />
    </div>
  )
})
