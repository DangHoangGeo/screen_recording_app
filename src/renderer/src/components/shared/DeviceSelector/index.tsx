import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../../lib/utils'

interface DeviceSelectorProps {
  kind: 'audioinput' | 'videoinput'
  value: string | null
  onChange: (deviceId: string | null) => void
  label: string
  disabled?: boolean
  compact?: boolean
}

export function DeviceSelector({
  kind,
  value,
  onChange,
  label,
  disabled = false,
  compact = false
}: DeviceSelectorProps) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])

  useEffect(() => {
    let alive = true

    const load = async () => {
      try {
        const all = await navigator.mediaDevices.enumerateDevices()
        if (!alive) return
        setDevices(all.filter((device) => device.kind === kind))
      } catch (error) {
        console.warn(`Failed to enumerate ${kind} devices`, error)
      }
    }

    void load()
    navigator.mediaDevices.addEventListener?.('devicechange', load)

    return () => {
      alive = false
      navigator.mediaDevices.removeEventListener?.('devicechange', load)
    }
  }, [kind])

  return (
    <label className={cn('block', compact && 'min-w-0')}>
      {!compact && (
        <span className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">
          {label}
        </span>
      )}
      <div className="relative">
        <select
          disabled={disabled || devices.length === 0}
          value={value ?? ''}
          onChange={(e) => {
            onChange(e.target.value || null)
          }}
          className={cn(
            'no-drag w-full appearance-none rounded-xl border border-[var(--color-border)]',
            'bg-[var(--color-surface-1)] text-[var(--color-text-primary)] shadow-sm',
            'px-3 pr-8 py-2 text-sm outline-none',
            'focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/20',
            compact && 'h-8 py-1 text-xs px-2.5 pr-7'
          )}
          title={label}
        >
          <option value="">
            {devices.length === 0
              ? `No ${kind === 'audioinput' ? 'microphones' : 'cameras'}`
              : `Default ${label}`}
          </option>
          {devices.map((device, index) => (
            <option key={device.deviceId} value={device.deviceId}>
              {device.label || `${label} ${index + 1}`}
            </option>
          ))}
        </select>
        <ChevronDown
          size={compact ? 14 : 16}
          className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
        />
      </div>
    </label>
  )
}
