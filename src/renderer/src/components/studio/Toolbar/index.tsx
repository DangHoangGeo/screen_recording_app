import type { ReactNode } from 'react'
import {
  Monitor,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Square,
  Pause,
  Play,
  Settings,
  Pencil,
  MoveRight,
  RectangleHorizontal,
  RotateCcw,
  Trash2
} from 'lucide-react'
import { motion } from 'framer-motion'
import { useLayoutStore, type WebcamStyle } from '../../../stores/layoutStore'
import { useRecordingStore } from '../../../stores/recordingStore'
import { useSettingsStore } from '../../../stores/settingsStore'
import { cn } from '../../../lib/utils'
import { DeviceSelector } from '../../shared/DeviceSelector'
import { useWebcam } from '../../../hooks/useWebcam'
import { useAnnotationStore, type AnnotationTool } from '../../../stores/annotationStore'
import { useCaptureStore } from '../../../stores/captureStore'

interface ToolbarProps {
  onOpenSourcePicker: () => void
  onOpenSettings: () => void
  onRecord: () => void
  onPause: () => void
  onResume: () => void
  onStop: () => void
}

function formatTime(ms: number) {
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function Toolbar({
  onOpenSourcePicker,
  onOpenSettings,
  onRecord,
  onPause,
  onResume,
  onStop
}: ToolbarProps) {
  const { status, elapsedMs } = useRecordingStore()
  const { micEnabled, setMicEnabled, selectedMicId, setSelectedMicId, selectedCamId, setSelectedCamId } =
    useSettingsStore()
  const { webcamStyle, setWebcamStyle } = useLayoutStore()
  const { webcamStream } = useCaptureStore()
  const { startWebcam, stopWebcam } = useWebcam()
  const {
    tool: annotationTool,
    setTool: setAnnotationTool,
    color: annotationColor,
    setColor: setAnnotationColor,
    strokeWidth,
    setStrokeWidth,
    elements: annotationElements,
    draftElement,
    undo: undoAnnotation,
    clearAll: clearAnnotations
  } = useAnnotationStore()

  const isRecording = status === 'recording'
  const isPaused = status === 'paused'
  const isActive = isRecording || isPaused

  return (
    <div className="drag-region relative z-10 flex items-center gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface-1)]/90 px-5 py-3 backdrop-blur-xl shadow-[0_8px_30px_rgba(46,72,120,0.08)]">
      {/* macOS traffic light spacer */}
      <div className="w-16 shrink-0" />

      {/* Source picker */}
      <button
        onClick={onOpenSourcePicker}
        disabled={isActive}
        className={cn(
          'no-drag flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-medium transition-all',
          'border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] text-[var(--color-text-primary)] shadow-sm',
          isActive && 'opacity-40 cursor-not-allowed'
        )}
      >
        <Monitor size={14} />
        Choose Source
      </button>

      <div className="h-5 w-px bg-[var(--color-border)] mx-1" />

      {/* Annotation tools */}
      <div className="no-drag flex items-center gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)]/95 px-1.5 py-1 shadow-sm">
        <ToolBtn
          active={annotationTool === 'pen'}
          onClick={() => setAnnotationTool('pen')}
          title="Pen"
          icon={<Pencil size={13} />}
        />
        <ToolBtn
          active={annotationTool === 'arrow'}
          onClick={() => setAnnotationTool('arrow')}
          title="Arrow"
          icon={<MoveRight size={13} />}
        />
        <ToolBtn
          active={annotationTool === 'rect'}
          onClick={() => setAnnotationTool('rect')}
          title="Rectangle"
          icon={<RectangleHorizontal size={13} />}
        />
        <div className="mx-1 h-4 w-px bg-[var(--color-border)]" />
        {(['#2563eb', '#ef4444', '#10b981', '#f59e0b', '#111827'] as const).map((c) => (
          <button
            key={c}
            onClick={() => setAnnotationColor(c)}
            title={`Color ${c}`}
            className={cn(
              'h-4 w-4 rounded-full ring-2 ring-offset-1 ring-offset-[var(--color-surface-1)] transition-transform hover:scale-110',
              annotationColor === c ? 'ring-[var(--color-text-primary)]' : 'ring-transparent'
            )}
            style={{ backgroundColor: c }}
          />
        ))}
        <input
          type="range"
          min="0.0015"
          max="0.01"
          step="0.0005"
          value={strokeWidth}
          onChange={(e) => setStrokeWidth(Number(e.target.value))}
          className="ml-1 w-16 accent-[var(--color-brand)]"
          title="Annotation width"
        />
        <ToolBtn
          active={false}
          onClick={undoAnnotation}
          title="Undo Annotation"
          disabled={annotationElements.length === 0}
          icon={<RotateCcw size={13} />}
        />
        <ToolBtn
          active={false}
          onClick={clearAnnotations}
          title="Clear Annotations"
          disabled={annotationElements.length === 0 && !draftElement}
          icon={<Trash2 size={13} />}
        />
      </div>

      <div className="h-5 w-px bg-[var(--color-border)] mx-1" />

      {/* Audio/Video controls group */}
      <div className="no-drag flex items-center gap-1.5">
        {/* Mic toggle */}
        <button
          onClick={() => setMicEnabled(!micEnabled)}
          className={cn(
            'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-sm font-medium transition-colors border',
            micEnabled
              ? 'border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] text-[var(--color-text-primary)]'
              : 'border-transparent bg-transparent text-[var(--color-text-muted)]'
          )}
        >
          {micEnabled ? <Mic size={14} /> : <MicOff size={14} />}
        </button>

        <div className="w-32">
          <DeviceSelector
            compact
            kind="audioinput"
            label="Mic"
            value={selectedMicId}
            disabled={isActive}
            onChange={setSelectedMicId}
          />
        </div>

        {/* Cam toggle */}
        <button
          onClick={async () => {
            if (webcamStyle === 'hidden') {
              setWebcamStyle('minimal')
              if (!webcamStream) {
                try {
                  await startWebcam(selectedCamId)
                } catch (error) {
                  console.warn('Failed to start webcam from toolbar toggle', error)
                }
              }
              return
            }

            setWebcamStyle('hidden')
            stopWebcam()
          }}
          className={cn(
            'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-sm font-medium transition-colors border',
            webcamStyle !== 'hidden'
              ? 'border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] text-[var(--color-text-primary)]'
              : 'border-transparent bg-transparent text-[var(--color-text-muted)]'
          )}
        >
          {webcamStyle !== 'hidden' ? <Video size={14} /> : <VideoOff size={14} />}
        </button>

        <div className="w-32">
          <DeviceSelector
            compact
            kind="videoinput"
            label="Camera"
            value={selectedCamId}
            disabled={isActive}
            onChange={(id) => {
              setSelectedCamId(id)
              if (webcamStyle !== 'hidden') {
                void startWebcam(id)
              }
            }}
          />
        </div>
      </div>

      <div className="flex-1" />

      {/* Recording timer (visible during recording) */}
      {isActive && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="no-drag flex items-center gap-2 mr-3"
        >
          <span
            className={cn(
              'block w-2 h-2 rounded-full',
              isRecording && 'bg-[var(--color-rec)] animate-pulse',
              isPaused && 'bg-[var(--color-warning)]'
            )}
          />
          <span className="font-mono text-sm font-semibold text-[var(--color-text-primary)] tabular-nums">
            {formatTime(elapsedMs)}
          </span>
        </motion.div>
      )}

      <button
        onClick={onOpenSettings}
        disabled={isActive}
        className={cn(
          'no-drag mr-2 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-2)]',
          isActive && 'opacity-40 cursor-not-allowed'
        )}
        title="Settings"
      >
        <Settings size={14} />
      </button>

      {/* Recording controls */}
      <div className="no-drag flex items-center gap-2">
        {isActive && (
          <button
            onClick={isRecording ? onPause : onResume}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-1)] hover:bg-[var(--color-surface-2)] transition-colors shadow-sm"
          >
            {isRecording ? <Pause size={14} /> : <Play size={14} />}
          </button>
        )}

        {isActive ? (
          <button
            onClick={onStop}
            className="flex items-center gap-2 rounded-full border border-[var(--color-rec)]/30 bg-[var(--color-rec)]/12 px-4 py-2 text-sm font-semibold text-[var(--color-rec)] transition-colors hover:bg-[var(--color-rec)]/18"
          >
            <Square size={12} fill="currentColor" />
            Stop
          </button>
        ) : (
          <motion.button
            onClick={onRecord}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            className="flex items-center gap-2 rounded-full bg-[var(--color-rec)] px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-[var(--color-rec)]/30 transition-all hover:brightness-105"
          >
            <motion.span
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
              className="block w-2 h-2 rounded-full bg-white"
            />
            Record
          </motion.button>
        )}
      </div>
    </div>
  )
}

function ToolBtn({
  active,
  onClick,
  title,
  icon,
  disabled = false
}: {
  active: boolean
  onClick: () => void
  title: string
  icon: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={cn(
        'flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
        active
          ? 'bg-[var(--color-brand)] text-white shadow-sm'
          : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-2)]',
        disabled && 'opacity-40'
      )}
    >
      {icon}
    </button>
  )
}
