import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Camera, Mic, Monitor, RefreshCw } from 'lucide-react'
import { systemAPI } from '../../../lib/ipc'
import { cn } from '../../../lib/utils'

type PermissionStatus = 'granted' | 'denied' | 'not-determined' | 'restricted' | 'unknown' | string

interface PermissionsState {
  screen: PermissionStatus
  camera: PermissionStatus
  microphone: PermissionStatus
}

interface PermissionGateProps {
  children: ReactNode
}

const DEFAULT_PERMISSIONS: PermissionsState = {
  screen: 'not-determined',
  camera: 'not-determined',
  microphone: 'not-determined'
}

export function PermissionGate({ children }: PermissionGateProps) {
  const [permissions, setPermissions] = useState<PermissionsState | null>(null)
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState<keyof PermissionsState | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const result = await systemAPI.checkPermissions()
      setPermissions(result)
    } catch (error) {
      console.warn('Failed to check permissions', error)
      setPermissions(DEFAULT_PERMISSIONS)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const allGranted = useMemo(() => {
    if (!permissions) return false
    return (
      permissions.screen === 'granted' &&
      permissions.camera === 'granted' &&
      permissions.microphone === 'granted'
    )
  }, [permissions])

  const handleRequest = useCallback(
    async (kind: keyof PermissionsState) => {
      setBusyKey(kind)
      try {
        if (kind === 'camera') await systemAPI.requestCameraPermission()
        if (kind === 'microphone') await systemAPI.requestMicPermission()
        if (kind === 'screen') await systemAPI.openScreenPrivacy()
      } finally {
        setBusyKey(null)
        if (kind !== 'screen') {
          await refresh()
        }
      }
    },
    [refresh]
  )

  if (loading || !permissions) {
    return (
      <div className="h-screen w-screen bg-[var(--color-surface-0)] flex items-center justify-center text-sm text-[var(--color-text-secondary)]">
        Checking permissions…
      </div>
    )
  }

  if (allGranted) {
    return <>{children}</>
  }

  return (
    <div className="h-screen w-screen bg-[var(--color-surface-0)] flex items-center justify-center p-6">
      <div className="w-full max-w-2xl rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] shadow-2xl p-6">
        <div className="mb-5">
          <h1 className="text-xl font-semibold text-[var(--color-text-primary)]">
            ScreenCast Studio needs access to continue
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Allow Camera, Microphone, and Screen Recording in macOS to use the studio.
          </p>
        </div>

        <div className="space-y-3">
          <PermissionRow
            icon={<Camera size={18} />}
            title="Camera"
            description="For your webcam overlay"
            status={permissions.camera}
            onAction={() => handleRequest('camera')}
            busy={busyKey === 'camera'}
            actionLabel="Allow"
          />
          <PermissionRow
            icon={<Mic size={18} />}
            title="Microphone"
            description="To record your voice"
            status={permissions.microphone}
            onAction={() => handleRequest('microphone')}
            busy={busyKey === 'microphone'}
            actionLabel="Allow"
          />
          <PermissionRow
            icon={<Monitor size={18} />}
            title="Screen Recording"
            description="Open System Settings and enable Screen Recording"
            status={permissions.screen}
            onAction={() => handleRequest('screen')}
            busy={busyKey === 'screen'}
            actionLabel="Open Settings"
          />
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-xs text-[var(--color-text-muted)]">
            After enabling Screen Recording, return to the app and refresh.
          </p>
          <button
            onClick={() => void refresh()}
            className="no-drag inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2 text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-surface-3)]"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>
    </div>
  )
}

interface PermissionRowProps {
  icon: ReactNode
  title: string
  description: string
  status: PermissionStatus
  onAction: () => void
  busy: boolean
  actionLabel: string
}

function PermissionRow({
  icon,
  title,
  description,
  status,
  onAction,
  busy,
  actionLabel
}: PermissionRowProps) {
  const granted = status === 'granted'

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 py-3">
      <div className="flex min-w-0 items-start gap-3">
        <div className="mt-0.5 text-[var(--color-text-secondary)]">{icon}</div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">{title}</p>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                granted
                  ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                  : 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
              )}
            >
              {granted ? 'Granted' : status}
            </span>
          </div>
          <p className="text-xs text-[var(--color-text-secondary)]">{description}</p>
        </div>
      </div>
      <button
        onClick={onAction}
        disabled={granted || busy}
        className={cn(
          'no-drag shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          granted
            ? 'bg-[var(--color-surface-1)] text-[var(--color-text-muted)] cursor-default'
            : 'bg-[var(--color-brand)] text-white hover:brightness-110',
          busy && 'opacity-70'
        )}
      >
        {granted ? 'Done' : busy ? 'Working…' : actionLabel}
      </button>
    </div>
  )
}
