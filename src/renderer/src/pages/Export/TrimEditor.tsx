import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { Download } from 'lucide-react'

interface TrimEditorProps {
  tmpPath: string
  fallbackDurationSec?: number
  disabled?: boolean
  onExport: (trimStartMs: number, trimEndMs: number) => void | Promise<void>
}

export function TrimEditor({
  tmpPath,
  fallbackDurationSec = 0,
  disabled = false,
  onExport
}: TrimEditorProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const timelineRef = useRef<HTMLDivElement>(null)
  const [durationSec, setDurationSec] = useState(0)
  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(0)
  const [dragging, setDragging] = useState<'start' | 'end' | null>(null)

  const src = useMemo(() => toFileUrl(tmpPath), [tmpPath])

  useEffect(() => {
    setDurationSec(0)
    setStartSec(0)
    setEndSec(0)
  }, [tmpPath])

  useEffect(() => {
    if (durationSec > 0) return
    if (fallbackDurationSec > 0) {
      setDurationSec(fallbackDurationSec)
      setEndSec(fallbackDurationSec)
    }
  }, [durationSec, fallbackDurationSec])

  const effectiveDuration = durationSec > 0 ? durationSec : Math.max(0, fallbackDurationSec)
  const effectiveEnd = endSec > 0 ? endSec : effectiveDuration
  const trimDuration = Math.max(0, effectiveEnd - startSec)

  const startPct = effectiveDuration > 0 ? (startSec / effectiveDuration) * 100 : 0
  const endPct = effectiveDuration > 0 ? (effectiveEnd / effectiveDuration) * 100 : 100

  const getSecFromMouseEvent = useCallback(
    (e: MouseEvent | ReactMouseEvent) => {
      if (!timelineRef.current || effectiveDuration <= 0) return 0
      const rect = timelineRef.current.getBoundingClientRect()
      const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width))
      return (x / rect.width) * effectiveDuration
    },
    [effectiveDuration]
  )

  const handleTimelineMouseDown = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      if (disabled || effectiveDuration <= 0) return
      const sec = getSecFromMouseEvent(e)
      // Determine which handle is closer
      const distToStart = Math.abs(sec - startSec)
      const distToEnd = Math.abs(sec - effectiveEnd)
      if (distToStart <= distToEnd) {
        setDragging('start')
        setStartSec(Math.min(sec, effectiveEnd - 0.1))
      } else {
        setDragging('end')
        setEndSec(Math.max(sec, startSec + 0.1))
      }
    },
    [disabled, effectiveDuration, startSec, effectiveEnd, getSecFromMouseEvent]
  )

  useEffect(() => {
    if (!dragging) return

    const onMove = (e: MouseEvent) => {
      const sec = getSecFromMouseEvent(e)
      if (dragging === 'start') {
        setStartSec(Math.max(0, Math.min(sec, effectiveEnd - 0.1)))
      } else {
        setEndSec(Math.min(effectiveDuration, Math.max(sec, startSec + 0.1)))
      }
      // Seek video to the handle position for preview
      if (videoRef.current) {
        videoRef.current.currentTime = dragging === 'start'
          ? Math.max(0, Math.min(sec, effectiveEnd - 0.1))
          : Math.min(effectiveDuration, Math.max(sec, startSec + 0.1))
      }
    }
    const onUp = () => setDragging(null)

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [dragging, effectiveDuration, effectiveEnd, startSec, getSecFromMouseEvent])

  return (
    <div className="grid gap-5">
      {/* Large video preview */}
      <div className="rounded-2xl border border-[var(--color-border)] bg-black overflow-hidden">
        <video
          ref={videoRef}
          src={src}
          controls
          preload="metadata"
          onLoadedMetadata={(e) => {
            const rawDuration = e.currentTarget.duration
            const duration = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 0
            if (duration > 0) {
              setDurationSec(duration)
              setEndSec(duration)
            }
          }}
          onDurationChange={(e) => {
            const rawDuration = e.currentTarget.duration
            const duration = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 0
            if (duration > 0) {
              setDurationSec(duration)
              setEndSec((prev) => (prev > 0 ? Math.min(prev, duration) : duration))
            }
          }}
          className="w-full aspect-video bg-black"
        />
      </div>

      {/* Timeline trim controls */}
      <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-5">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-medium text-[var(--color-text-primary)]">Trim</p>
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="rounded-md bg-[var(--color-surface-2)] px-2 py-1 text-[var(--color-text-secondary)]">
              {formatTime(startSec)}
            </span>
            <span className="text-[var(--color-text-muted)]">to</span>
            <span className="rounded-md bg-[var(--color-surface-2)] px-2 py-1 text-[var(--color-text-secondary)]">
              {formatTime(effectiveEnd)}
            </span>
          </div>
        </div>

        {/* Visual timeline bar */}
        <div
          ref={timelineRef}
          className="relative h-10 rounded-lg bg-[var(--color-surface-2)] cursor-pointer select-none overflow-hidden"
          onMouseDown={handleTimelineMouseDown}
        >
          {/* Dimmed regions outside trim */}
          <div
            className="absolute inset-y-0 left-0 bg-black/50 rounded-l-lg"
            style={{ width: `${startPct}%` }}
          />
          <div
            className="absolute inset-y-0 right-0 bg-black/50 rounded-r-lg"
            style={{ width: `${100 - endPct}%` }}
          />

          {/* Active trim region */}
          <div
            className="absolute inset-y-0 border-y-2 border-[var(--color-brand)]"
            style={{ left: `${startPct}%`, width: `${endPct - startPct}%` }}
          />

          {/* Start handle */}
          <div
            className="absolute inset-y-0 w-3 cursor-ew-resize group"
            style={{ left: `calc(${startPct}% - 6px)` }}
          >
            <div className="absolute inset-y-1 left-1 w-1.5 rounded-full bg-[var(--color-brand)] group-hover:bg-white transition-colors shadow-md" />
          </div>

          {/* End handle */}
          <div
            className="absolute inset-y-0 w-3 cursor-ew-resize group"
            style={{ left: `calc(${endPct}% - 6px)` }}
          >
            <div className="absolute inset-y-1 left-1 w-1.5 rounded-full bg-[var(--color-brand)] group-hover:bg-white transition-colors shadow-md" />
          </div>
        </div>

        {/* Duration labels */}
        <div className="mt-2 flex items-center justify-between text-xs text-[var(--color-text-muted)]">
          <span>0:00</span>
          <span>{formatTime(effectiveDuration)}</span>
        </div>

        {/* Export controls */}
        <div className="mt-5 flex items-center justify-between gap-4">
          <div className="text-sm text-[var(--color-text-secondary)]">
            Export length: <span className="font-mono font-medium text-[var(--color-text-primary)]">{formatTime(trimDuration)}</span>
          </div>
          <button
            disabled={disabled || effectiveDuration <= 0 || trimDuration <= 0}
            onClick={() => onExport(Math.round(startSec * 1000), Math.round(effectiveEnd * 1000))}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-brand)] px-6 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-40 transition-all shadow-lg shadow-[var(--color-brand)]/25"
          >
            <Download size={15} />
            Export MP4
          </button>
        </div>
      </div>
    </div>
  )
}

function toFileUrl(filePath: string) {
  return encodeURI(`file://${filePath}`)
}

function formatTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}
