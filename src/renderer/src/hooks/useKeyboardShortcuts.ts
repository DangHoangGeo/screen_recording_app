import { useEffect } from 'react'
import type { RecordingStatus } from '../stores/recordingStore'

interface KeyboardShortcutHandlers {
  status: RecordingStatus
  onRecord: () => void
  onPause: () => void
  onResume: () => void
  onStop: () => void
  onOpenSettings: () => void
}

export function useKeyboardShortcuts(handlers: KeyboardShortcutHandlers) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return

      if (e.metaKey && e.key === ',') {
        e.preventDefault()
        handlers.onOpenSettings()
        return
      }

      if (e.metaKey && e.shiftKey && e.code === 'KeyR') {
        e.preventDefault()
        handlers.onRecord()
        return
      }

      if (e.code === 'Escape') {
        if (handlers.status === 'recording' || handlers.status === 'paused') {
          e.preventDefault()
          handlers.onStop()
        }
        return
      }

      if (e.code === 'Space') {
        e.preventDefault()
        if (handlers.status === 'recording') handlers.onPause()
        else if (handlers.status === 'paused') handlers.onResume()
        else if (handlers.status === 'idle') handlers.onRecord()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handlers])
}
