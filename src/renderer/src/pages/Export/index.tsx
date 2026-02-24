import { useCallback } from 'react'
import { CheckCircle2, FolderOpen, FileVideo2, AlertTriangle, ClipboardCopy, ArrowLeft } from 'lucide-react'
import { motion } from 'framer-motion'
import { useRecordingStore } from '../../stores/recordingStore'
import { exportAPI } from '../../lib/ipc'
import { useSettingsStore } from '../../stores/settingsStore'
import { TrimEditor } from './TrimEditor'

interface ExportPageProps {
  onDone: () => void
}

export function ExportPage({ onDone }: ExportPageProps) {
  const {
    status,
    elapsedMs,
    exportProgress,
    exportedPath,
    exportError,
    chapters,
    tmpRecordingPath,
    setStatus,
    setExportError,
    setExportProgress,
    setExportedPath
  } = useRecordingStore()
  const { quality, fps } = useSettingsStore()

  const isProcessing = status === 'processing'
  const isError = Boolean(exportError)
  const isSuccess = status === 'done' && !exportError && Boolean(exportedPath)
  const isReadyToTrim = Boolean(tmpRecordingPath) && (status === 'ready' || (!isProcessing && !isSuccess && !isError))

  const handleExport = useCallback(
    async (trimStartMs: number, trimEndMs: number) => {
      if (!tmpRecordingPath) return

      setStatus('processing')
      setExportError(null)
      setExportProgress(0)

      const unsubscribe = exportAPI.onProgress((pct) => setExportProgress(Math.round(pct)))

      try {
        const outputPath = await exportAPI.process(tmpRecordingPath, {
          quality,
          fps,
          trimStartMs,
          trimEndMs
        })
        const savedPath = await exportAPI.save(outputPath)
        setExportedPath(savedPath ?? outputPath)
        setExportProgress(100)
        await copyChapters(chapters)
        setStatus('done')
      } catch (error) {
        setExportError(error instanceof Error ? error.message : 'Export failed')
        setStatus('done')
      } finally {
        unsubscribe()
      }
    },
    [
      chapters,
      fps,
      quality,
      setExportError,
      setExportProgress,
      setExportedPath,
      setStatus,
      tmpRecordingPath
    ]
  )

  return (
    <div className="relative flex h-screen flex-col bg-[var(--color-surface-0)]">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-10 top-4 h-44 w-44 rounded-full bg-[var(--color-brand)]/10 blur-3xl" />
        <div className="absolute right-10 top-12 h-40 w-40 rounded-full bg-[var(--color-brand-warm)]/12 blur-3xl" />
      </div>
      {/* Header */}
      <div className="drag-region relative z-10 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface-1)]/90 px-5 py-3 backdrop-blur-xl">
        <div className="w-16 shrink-0" />
        <button
          onClick={onDone}
          className="no-drag inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-primary)] shadow-sm hover:bg-[var(--color-surface-2)]"
        >
          <ArrowLeft size={14} />
          Studio
        </button>
        <h1 className="text-sm font-semibold text-[var(--color-text-primary)]">Export</h1>
        <div className="flex-1" />
        {isReadyToTrim && (
          <span className="no-drag text-xs text-[var(--color-text-secondary)]">
            Duration: {formatTime(elapsedMs)}
          </span>
        )}
      </div>

      {/* Main content */}
      <div className="relative z-10 flex-1 overflow-y-auto">
        {isProcessing && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex h-full flex-col items-center justify-center gap-6 p-8"
          >
            <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-1)]/92 p-8 text-center shadow-[0_24px_80px_rgba(34,50,82,0.1)] backdrop-blur-xl">
              <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">
                Encoding your recording
              </h1>
              <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
                Converting to MP4 with hardware acceleration
              </p>
              <div className="mt-6 w-full max-w-md">
                <div className="relative h-2 overflow-hidden rounded-full bg-[var(--color-surface-2)]">
                  <motion.div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${Math.max(2, exportProgress)}%`,
                      background: 'linear-gradient(90deg, var(--color-brand-dim), var(--color-brand))'
                    }}
                    initial={{ width: '2%' }}
                    animate={{ width: `${Math.max(2, exportProgress)}%` }}
                    transition={{ duration: 0.3 }}
                  />
                  {exportProgress < 100 && (
                    <motion.div
                      className="absolute inset-0"
                      style={{
                        background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.22) 50%, transparent 100%)',
                        backgroundSize: '200% 100%'
                      }}
                      animate={{ backgroundPosition: ['200% 0', '-200% 0'] }}
                      transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
                    />
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="font-mono text-[var(--color-text-primary)]">{exportProgress}%</span>
                  <span className="text-[var(--color-text-muted)]">
                    {exportProgress < 100 ? 'Encoding…' : 'Finalizing…'}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {isReadyToTrim && tmpRecordingPath && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto w-full max-w-5xl p-6"
          >
            <div className="mb-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-1)]/85 p-5 shadow-[0_18px_60px_rgba(39,58,92,0.07)] backdrop-blur-xl">
              <h1 className="text-xl font-semibold text-[var(--color-text-primary)]">
                Review & Export
              </h1>
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                Preview your recording, trim if needed, then export as MP4.
              </p>
            </div>
            <TrimEditor
              tmpPath={tmpRecordingPath}
              fallbackDurationSec={Math.max(0, elapsedMs / 1000)}
              disabled={isProcessing}
              onExport={handleExport}
            />
          </motion.div>
        )}

        {isError && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex h-full flex-col items-center justify-center gap-6 p-8"
          >
            <div className="flex max-w-md flex-col items-center gap-4 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-warning)]/10">
                <AlertTriangle className="text-[var(--color-warning)]" size={24} />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-[var(--color-text-primary)]">
                  Export failed
                </h1>
                <p className="mt-2 text-sm text-[var(--color-text-secondary)]">{exportError}</p>
              </div>
              <button
                onClick={onDone}
                className="rounded-xl bg-[var(--color-surface-2)] px-6 py-2.5 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-3)] transition-colors"
              >
                Back to Studio
              </button>
            </div>
          </motion.div>
        )}

        {isSuccess && exportedPath && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex h-full flex-col items-center justify-center gap-6 p-8"
          >
            <div className="flex max-w-lg flex-col items-center gap-5 text-center">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-success)]/10"
              >
                <CheckCircle2 className="text-[var(--color-success)]" size={28} />
              </motion.div>

              <div>
                <h1 className="text-xl font-semibold text-[var(--color-text-primary)]">
                  Recording saved
                </h1>
                <p className="mt-2 max-w-md break-all text-xs text-[var(--color-text-muted)] font-mono">
                  {exportedPath}
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => void exportAPI.openFile(exportedPath)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-brand)] px-5 py-2.5 text-sm font-medium text-white hover:brightness-110 transition-all shadow-lg shadow-[var(--color-brand)]/25"
                >
                  <FileVideo2 size={16} />
                  Open File
                </button>
                <button
                  onClick={() => void exportAPI.showInFinder(exportedPath)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-surface-2)] px-5 py-2.5 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-3)] transition-colors"
                >
                  <FolderOpen size={16} />
                  Show in Finder
                </button>
              </div>

              <button
                onClick={onDone}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-6 py-2.5 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)] transition-colors"
              >
                Record Another
              </button>

              {chapters.length > 0 && (
                <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4 text-left">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
                      Chapters ({chapters.length})
                    </p>
                    <button
                      onClick={() => void copyChapters(chapters)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-surface-3)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-primary)] hover:brightness-110 transition-colors"
                    >
                      <ClipboardCopy size={12} />
                      Copy for YouTube
                    </button>
                  </div>
                  <pre className="m-0 max-h-32 overflow-auto whitespace-pre-wrap break-words text-xs text-[var(--color-text-secondary)] font-mono">
                    {toChapterText(chapters)}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {!isProcessing && !isError && !isSuccess && !isReadyToTrim && (
          <div className="flex h-full flex-col items-center justify-center gap-4 p-8">
            <h1 className="text-lg font-semibold text-[var(--color-text-primary)]">
              No export in progress
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Return to Studio to start a recording.
            </p>
            <button
              onClick={onDone}
              className="rounded-xl bg-[var(--color-surface-2)] px-6 py-2.5 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-3)] transition-colors"
            >
              Back to Studio
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

async function copyChapters(chapters: { timestampMs: number; label: string }[]) {
  if (chapters.length === 0) return
  if (!navigator.clipboard?.writeText) return
  try {
    await navigator.clipboard.writeText(toChapterText(chapters))
  } catch (error) {
    console.warn('Failed to copy chapters', error)
  }
}

function toChapterText(chapters: { timestampMs: number; label: string }[]) {
  return chapters.map((c) => `${formatChapterTime(c.timestampMs)} ${c.label}`).join('\n')
}

function formatChapterTime(ms: number) {
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatTime(ms: number) {
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
