import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Monitor, AppWindow, Globe, Search } from 'lucide-react'
import { captureAPI } from '../../../lib/ipc'
import { useScreenCapture } from '../../../hooks/useScreenCapture'
import { useCaptureStore } from '../../../stores/captureStore'
import { useRecordingStore } from '../../../stores/recordingStore'
import type { DesktopSource } from '../../../stores/captureStore'
import { cn } from '../../../lib/utils'

interface SourcePickerProps {
  open: boolean
  onClose: () => void
}

export function SourcePicker({ open, onClose }: SourcePickerProps) {
  const [sources, setSources] = useState<DesktopSource[]>([])
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<'screen' | 'window' | 'browser'>('screen')
  const [query, setQuery] = useState('')
  const { selectSource } = useScreenCapture()
  const { selectedSource } = useCaptureStore()

  const recordingStatus = useRecordingStore((s) => s.status)
  const isRecording = recordingStatus === 'recording' || recordingStatus === 'paused'

  useEffect(() => {
    if (!open) return
    // Don't poll for sources while actively recording — it wastes resources
    if (isRecording) return
    let cancelled = false

    const load = async () => {
      try {
        if (!cancelled) setLoading(true)
        const s = await captureAPI.getSources()
        if (!cancelled) {
          setSources(s)
        }
      } catch (error) {
        console.warn('Failed to load desktop sources', error)
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void load()
    const timer = window.setInterval(() => void load(), 2000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [open, isRecording])

  const filtered = sources.filter((source) => {
    const isScreen = source.id.startsWith('screen:')
    const isBrowser = isBrowserWindow(source)
    if (tab === 'screen' && !isScreen) return false
    if (tab === 'browser' && (!source.id.startsWith('window:') || !isBrowser)) return false
    if (tab === 'window' && (!source.id.startsWith('window:') || isBrowser)) return false
    if (!query.trim()) return true
    return source.name.toLowerCase().includes(query.trim().toLowerCase())
  })

  async function handleSelect(source: DesktopSource) {
    await selectSource(source)
    onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-[rgba(15,23,42,0.28)] backdrop-blur-md"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="fixed inset-x-0 top-1/2 z-50 mx-auto flex max-h-[520px] w-[720px] -translate-y-1/2 flex-col overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-1)]/95 shadow-[0_30px_120px_rgba(33,49,84,0.18)] backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-gradient-to-r from-[var(--color-brand)]/6 via-transparent to-[var(--color-brand-warm)]/10 px-5 py-4">
              <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
                Choose a source
              </h2>
              <button
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-2)]"
              >
                <X size={14} />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 px-5 pb-0 pt-3">
              {(['screen', 'window', 'browser'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-all border',
                    tab === t
                      ? 'border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-text-primary)] shadow-sm'
                      : 'border-transparent text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text-secondary)]'
                  )}
                >
                  {t === 'screen' ? (
                    <Monitor size={13} />
                  ) : t === 'browser' ? (
                    <Globe size={13} />
                  ) : (
                    <AppWindow size={13} />
                  )}
                  {t === 'screen' ? 'Screens' : t === 'browser' ? 'Browser Tabs' : 'Windows'}
                </button>
              ))}
            </div>

            <div className="px-5 pt-3">
              <label className="relative block">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search sources..."
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] py-2.5 pl-9 pr-3 text-sm text-[var(--color-text-primary)] shadow-sm outline-none focus:border-[var(--color-brand)]"
                />
              </label>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto p-4">
              {loading ? (
                <div className="flex items-center justify-center h-32 text-[var(--color-text-muted)] text-sm">
                  Loading sources…
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-[var(--color-text-muted)] text-sm">
                  No {tab === 'screen' ? 'screens' : 'windows'} found
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {filtered.map((source) => (
                    <button
                      key={source.id}
                      onClick={() => handleSelect(source)}
                      className={cn(
                        'group flex flex-col gap-2 rounded-2xl border p-2.5 text-left transition-all',
                        selectedSource?.id === source.id
                          ? 'border-[var(--color-brand)] bg-[var(--color-surface-1)] shadow-[0_10px_24px_rgba(37,99,235,0.12)]'
                          : 'border-transparent hover:border-[var(--color-border)] hover:bg-[var(--color-surface-1)]'
                      )}
                    >
                      <div
                        className={cn(
                          'w-full aspect-video overflow-hidden rounded-xl bg-[var(--color-surface-0)] ring-1 transition-all',
                          selectedSource?.id === source.id
                            ? 'ring-[var(--color-brand)]'
                            : 'ring-[var(--color-border)] group-hover:ring-[var(--color-brand)]'
                        )}
                      >
                        <img
                          src={source.thumbnail}
                          alt={source.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex items-center gap-1.5 px-0.5">
                        {source.appIcon ? (
                          <img src={source.appIcon} alt="" className="h-4 w-4 rounded-sm object-contain" />
                        ) : null}
                        <span className="truncate text-xs font-medium text-[var(--color-text-secondary)]">
                          {source.name}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

function isBrowserWindow(source: DesktopSource) {
  const name = source.name.toLowerCase()
  return (
    name.includes('chrome') ||
    name.includes('safari') ||
    name.includes('firefox') ||
    name.includes('edge')
  )
}
