import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSettingsStore } from '../../stores/settingsStore'
import { useLayoutStore, type WebcamStyle } from '../../stores/layoutStore'
import { DeviceSelector } from '../../components/shared/DeviceSelector'
import { useWebcam } from '../../hooks/useWebcam'

interface SettingsPageProps {
  onClose: () => void
}

const webcamStyles: WebcamStyle[] = ['phone', 'circle', 'minimal', 'hidden']
const webcamBorderColors = ['#ffffff', '#8f7cff', '#22c55e', '#f59e0b', '#ff5b5b', '#0ea5e9']
const videoGradientPresets: Array<[string, string]> = [
  ['#1b2540', '#0b0e15'],
  ['#132a3d', '#09131f'],
  ['#3b1d40', '#140a1f'],
  ['#1d3b34', '#07130f'],
  ['#2f1f17', '#140d08']
]

export function SettingsPage({ onClose }: SettingsPageProps) {
  const {
    quality,
    fps,
    micEnabled,
    systemAudioEnabled,
    countdownEnabled,
    videoFrameTheme,
    videoGradientStart,
    videoGradientEnd,
    selectedMicId,
    selectedCamId,
    setQuality,
    setFPS,
    setMicEnabled,
    setSystemAudioEnabled,
    setCountdownEnabled,
    setVideoFrameTheme,
    setVideoGradientStart,
    setVideoGradientEnd,
    setSelectedMicId,
    setSelectedCamId
  } = useSettingsStore()
  const {
    webcamStyle,
    webcamHeightScale,
    webcamBorderColor,
    webcamBorderWidth,
    setWebcamStyle,
    setWebcamHeightScale,
    setWebcamBorderColor,
    setWebcamBorderWidth
  } = useLayoutStore()
  const { startWebcam } = useWebcam()

  return (
    <motion.div
      initial={{ x: 28, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 28, opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="relative flex h-screen flex-col bg-[var(--color-surface-0)]"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-12 top-0 h-48 w-48 rounded-full bg-[var(--color-brand)]/10 blur-3xl" />
        <div className="absolute right-12 top-10 h-40 w-40 rounded-full bg-[var(--color-brand-warm)]/12 blur-3xl" />
      </div>

      <div className="drag-region relative z-10 flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface-1)]/90 px-5 py-3 backdrop-blur-xl">
        <div className="w-16 shrink-0" />
        <button
          onClick={onClose}
          className="no-drag inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-primary)] shadow-sm hover:bg-[var(--color-surface-2)]"
        >
          <ArrowLeft size={14} />
          Back
        </button>
        <h1 className="text-sm font-semibold text-[var(--color-text-primary)]">Settings</h1>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-4xl flex-1 overflow-y-auto p-6">
        <div className="grid gap-5">
          <Section title="Recording">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Quality">
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value as 'lossless' | 'high' | 'balanced')}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3 py-2 text-sm shadow-sm"
                >
                  <option value="lossless">Lossless</option>
                  <option value="high">High</option>
                  <option value="balanced">Balanced</option>
                </select>
              </Field>
              <Field label="Frame Rate">
                <select
                  value={String(fps)}
                  onChange={(e) => setFPS(Number(e.target.value) as 24 | 30 | 60)}
                  className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3 py-2 text-sm shadow-sm"
                >
                  <option value="24">24 fps</option>
                  <option value="30">30 fps</option>
                  <option value="60">60 fps</option>
                </select>
              </Field>
            </div>
            <ToggleRow
              label="Countdown"
              description="Show a 3-second countdown before recording starts"
              checked={countdownEnabled}
              onChange={setCountdownEnabled}
            />
            <Field label="Final Video Theme">
              <select
                value={videoFrameTheme}
                onChange={(e) => setVideoFrameTheme(e.target.value as 'dark' | 'light')}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3 py-2 text-sm shadow-sm"
              >
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </Field>
            <Field label="Final Video Gradient">
              <div className="grid gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] p-3 shadow-sm">
                <div
                  className="h-14 rounded-xl border border-[var(--color-border)]"
                  style={{ background: `linear-gradient(135deg, ${videoGradientStart}, ${videoGradientEnd})` }}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs text-[var(--color-text-secondary)]">Start</span>
                    <div className="flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-2 py-2">
                      <input
                        type="color"
                        value={videoGradientStart}
                        onChange={(e) => setVideoGradientStart(e.target.value)}
                        className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <code className="text-xs text-[var(--color-text-secondary)]">{videoGradientStart}</code>
                    </div>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs text-[var(--color-text-secondary)]">End</span>
                    <div className="flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-2 py-2">
                      <input
                        type="color"
                        value={videoGradientEnd}
                        onChange={(e) => setVideoGradientEnd(e.target.value)}
                        className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                      />
                      <code className="text-xs text-[var(--color-text-secondary)]">{videoGradientEnd}</code>
                    </div>
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  {videoGradientPresets.map(([start, end]) => {
                    const isActive = start === videoGradientStart && end === videoGradientEnd
                    return (
                      <button
                        key={`${start}-${end}`}
                        type="button"
                        onClick={() => {
                          setVideoGradientStart(start)
                          setVideoGradientEnd(end)
                        }}
                        className={`h-8 w-12 rounded-lg border transition-transform hover:scale-105 ${
                          isActive ? 'border-[var(--color-text-primary)] shadow-sm' : 'border-[var(--color-border)]'
                        }`}
                        style={{ background: `linear-gradient(135deg, ${start}, ${end})` }}
                        title={`${start} → ${end}`}
                      />
                    )
                  })}
                </div>
              </div>
            </Field>
          </Section>

          <Section title="Audio">
            <ToggleRow
              label="Microphone"
              description="Include microphone audio in the final recording"
              checked={micEnabled}
              onChange={setMicEnabled}
            />
            <ToggleRow
              label="System Audio"
              description="Try to capture desktop audio (availability depends on macOS setup)"
              checked={systemAudioEnabled}
              onChange={setSystemAudioEnabled}
            />
            <DeviceSelector
              kind="audioinput"
              label="Microphone Device"
              value={selectedMicId}
              onChange={setSelectedMicId}
            />
          </Section>

          <Section title="Camera">
            <DeviceSelector
              kind="videoinput"
              label="Camera Device"
              value={selectedCamId}
              onChange={(id) => {
                setSelectedCamId(id)
                void startWebcam(id)
              }}
            />
            <Field label="Webcam Style">
              <select
                value={webcamStyle}
                onChange={(e) => setWebcamStyle(e.target.value as WebcamStyle)}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-3 py-2 text-sm shadow-sm"
              >
                {webcamStyles.map((style) => (
                  <option key={style} value={style}>
                    {style[0].toUpperCase() + style.slice(1)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`Webcam Height (${Math.round(webcamHeightScale * 100)}%)`}>
              <input
                type="range"
                min={60}
                max={120}
                step={5}
                value={Math.round(webcamHeightScale * 100)}
                onChange={(e) => setWebcamHeightScale(Number(e.target.value) / 100)}
                className="w-full accent-[var(--color-brand)]"
              />
            </Field>
            <Field label={`Border Size (${webcamBorderWidth}px)`}>
              <input
                type="range"
                min={1}
                max={12}
                step={1}
                value={webcamBorderWidth}
                onChange={(e) => setWebcamBorderWidth(Number(e.target.value))}
                className="w-full accent-[var(--color-brand)]"
              />
            </Field>
            <Field label="Border Color">
              <div className="flex flex-wrap gap-2">
                {webcamBorderColors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setWebcamBorderColor(color)}
                    className={`h-7 w-7 rounded-full ring-2 ring-offset-2 ring-offset-[var(--color-surface-1)] transition-transform hover:scale-105 ${
                      webcamBorderColor === color ? 'ring-[var(--color-text-primary)]' : 'ring-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                    title={color}
                  />
                ))}
              </div>
            </Field>
          </Section>
        </div>
      </div>
    </motion.div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-1)]/92 p-5 shadow-[0_18px_60px_rgba(39,58,92,0.08)] backdrop-blur-xl">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-[var(--color-text-secondary)]">
        {title}
      </h2>
      <div className="grid gap-4">{children}</div>
    </section>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-[var(--color-text-secondary)]">
        {label}
      </span>
      {children}
    </label>
  )
}

function ToggleRow({
  label,
  description,
  checked,
  onChange
}: {
  label: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-1)] px-4 py-3 shadow-sm">
      <div>
        <p className="text-sm font-medium text-[var(--color-text-primary)]">{label}</p>
        <p className="text-xs text-[var(--color-text-secondary)]">{description}</p>
      </div>
      <button
        type="button"
        aria-pressed={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 rounded-full transition-colors ${
          checked ? 'bg-[var(--color-brand)]' : 'bg-[var(--color-surface-3)]'
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  )
}
