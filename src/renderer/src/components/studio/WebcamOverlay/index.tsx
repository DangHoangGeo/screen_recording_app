import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLayoutStore, type WebcamStyle } from '../../../stores/layoutStore'
import { useCaptureStore } from '../../../stores/captureStore'
import { cn } from '../../../lib/utils'

const styleVariants: Record<WebcamStyle, string> = {
  phone: 'rounded-2xl shadow-xl shadow-black/30',
  circle: 'rounded-full shadow-2xl shadow-black/60',
  minimal: 'rounded-lg',
  hidden: ''
}

export const WebcamOverlay = forwardRef<HTMLVideoElement, Record<string, never>>(function WebcamOverlay(
  _props,
  ref
) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { webcamStream } = useCaptureStore()
  const { webcamStyle, webcamBorderColor, webcamBorderWidth, webcamHeightScale } = useLayoutStore()

  useEffect(() => {
    if (!videoRef.current) return
    videoRef.current.srcObject = webcamStream ?? null
  }, [webcamStream, webcamStyle])

  useImperativeHandle(ref, () => videoRef.current as HTMLVideoElement, [webcamStream, webcamStyle])

  return (
    <div className="flex h-full w-full flex-col items-center gap-2 border-l border-[var(--color-border)] bg-transparent p-1.5">
      {/* Webcam preview */}
      <AnimatePresence>
        {webcamStyle !== 'hidden' && webcamStream && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            className={cn(
              'relative overflow-hidden bg-black',
              'w-full self-center my-auto',
              styleVariants[webcamStyle]
            )}
            style={{
              aspectRatio: webcamStyle === 'circle' ? '1 / 1' : `${9 / (16 * Math.max(0.6, Math.min(1.2, webcamHeightScale || 1)))} / 1`,
              borderStyle: 'solid',
              borderColor: webcamBorderColor,
              borderWidth: webcamBorderWidth
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover scale-x-[-1]"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {webcamStyle === 'hidden' && (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-center text-xs text-[var(--color-text-muted)]">
            Camera hidden
          </p>
        </div>
      )}
    </div>
  )
})
