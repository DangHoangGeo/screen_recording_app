import { useEffect, useRef, useState } from 'react'
import { useRecordingStore } from '../../../stores/recordingStore'
import { useSettingsStore } from '../../../stores/settingsStore'
import { cn } from '../../../lib/utils'

function formatTime(ms: number) {
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function estimateFileSize(elapsedMs: number, bitrate: number): string {
  const bytes = (elapsedMs / 1000) * (bitrate / 8)
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

export function StatusBar() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { status, elapsedMs, chapters, addChapter } = useRecordingStore()
  const { quality, fps, micEnabled, selectedMicId } = useSettingsStore()
  const [chapterAdded, setChapterAdded] = useState(false)

  const isRecording = status === 'recording'
  const isPaused = status === 'paused'
  const isActive = isRecording || isPaused

  const qualityLabel = quality === 'lossless' ? '4K Lossless' : quality === 'high' ? '1080p High' : '1080p'
  const bitrate = quality === 'lossless' ? 80_000_000 : quality === 'high' ? 40_000_000 : 20_000_000

  useEffect(() => {
    // Avoid opening a second microphone stream while recording.
    // On macOS this can make the default/built-in mic disappear or fail.
    if (!micEnabled || isActive || !canvasRef.current) return

    let mounted = true
    let rafId = 0
    let stream: MediaStream | null = null
    let audioContext: AudioContext | null = null

    const setup = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: selectedMicId ? { deviceId: { exact: selectedMicId } } : true,
          video: false
        })
        if (!mounted || !canvasRef.current) return

        audioContext = new AudioContext()
        await audioContext.resume().catch(() => undefined)
        const analyser = audioContext.createAnalyser()
        analyser.fftSize = 256
        analyser.smoothingTimeConstant = 0.8

        const source = audioContext.createMediaStreamSource(stream)
        source.connect(analyser)

        const data = new Uint8Array(analyser.frequencyBinCount)
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        const draw = () => {
          if (!mounted) return
          analyser.getByteFrequencyData(data)

          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.fillStyle = 'rgba(255,255,255,0.55)'
          ctx.fillRect(0, 0, canvas.width, canvas.height)

          const barCount = 24
          const gap = 2
          const barW = (canvas.width - gap * (barCount - 1)) / barCount

          for (let i = 0; i < barCount; i++) {
            const value = data[Math.floor((i / barCount) * data.length)] / 255
            const h = Math.max(2, value * canvas.height)
            const x = i * (barW + gap)
            const y = canvas.height - h
            ctx.fillStyle = value > 0.7 ? 'rgba(239,68,68,0.95)' : 'rgba(59,130,246,0.95)'
            ctx.beginPath()
            ctx.roundRect(x, y, barW, h, 1)
            ctx.fill()
          }

          rafId = requestAnimationFrame(draw)
        }

        draw()
      } catch {
        // Ignore meter failures when mic permission is denied.
      }
    }

    void setup()

    return () => {
      mounted = false
      cancelAnimationFrame(rafId)
      stream?.getTracks().forEach((track) => track.stop())
      if (audioContext) {
        void audioContext.close().catch(() => undefined)
      }
    }
  }, [isActive, micEnabled, selectedMicId])

  const handleAddChapter = () => {
    addChapter({
      timestampMs: elapsedMs,
      label: `Chapter ${chapters.length + 1}`
    })
    setChapterAdded(true)
    setTimeout(() => setChapterAdded(false), 1500)
  }

  return (
    <div className="relative z-10 flex items-center gap-4 border-t border-[var(--color-border)] bg-[var(--color-surface-1)]/90 px-5 py-2.5 text-xs backdrop-blur-xl shadow-[0_-10px_30px_rgba(40,57,89,0.05)]">
      {/* Timer */}
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            'block w-2 h-2 rounded-full transition-colors',
            isRecording && 'bg-[var(--color-rec)] animate-pulse',
            isPaused && 'bg-[var(--color-warning)]',
            !isActive && 'bg-[var(--color-text-muted)]'
          )}
        />
        <span className="font-mono text-sm font-semibold text-[var(--color-text-primary)] tabular-nums min-w-[4.5rem]">
          {formatTime(elapsedMs)}
        </span>
      </div>

      <div className="h-4 w-px bg-[var(--color-border)]" />

      {/* Audio waveform */}
      <canvas
        ref={canvasRef}
        width={120}
        height={24}
        className={cn(
          'rounded-lg border border-[var(--color-border)] bg-white/85 shadow-inner',
          !micEnabled && 'opacity-30'
        )}
        aria-label="Audio waveform"
      />
      {micEnabled && !isActive && (
        <span className="text-[10px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
          Mic Test
        </span>
      )}

      <div className="h-4 w-px bg-[var(--color-border)]" />

      {/* Quality and FPS */}
      <div className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
        <span className="font-medium">{qualityLabel}</span>
        <span className="text-[var(--color-text-muted)]">/</span>
        <span>{fps} fps</span>
      </div>

      {/* File size estimate */}
      {isActive && elapsedMs > 0 && (
        <>
          <div className="h-4 w-px bg-[var(--color-border)]" />
          <span className="font-mono text-[var(--color-text-muted)]">
            ~{estimateFileSize(elapsedMs, bitrate)}
          </span>
        </>
      )}

      {/* Chapter marker */}
      {isActive && (
        <>
          <div className="h-4 w-px bg-[var(--color-border)]" />
          <button
            onClick={handleAddChapter}
            className={cn(
              'rounded-lg px-2.5 py-1 text-xs font-medium transition-colors',
              chapterAdded
                ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                : 'border border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)]'
            )}
          >
            {chapterAdded ? 'Added!' : '+ Chapter'}
          </button>
          {chapters.length > 0 && (
            <span className="text-[var(--color-text-muted)]">{chapters.length}</span>
          )}
        </>
      )}

      <div className="flex-1" />

      {/* Status text */}
      <span className={cn(
        'text-xs font-medium',
        isRecording ? 'text-[var(--color-rec)]' : 'text-[var(--color-text-muted)]'
      )}>
        {status === 'idle' && 'Ready'}
        {status === 'countdown' && 'Starting…'}
        {status === 'recording' && 'Recording'}
        {status === 'paused' && 'Paused'}
        {status === 'ready' && 'Ready to export'}
        {status === 'processing' && 'Encoding…'}
        {status === 'done' && 'Saved'}
      </span>
    </div>
  )
}
