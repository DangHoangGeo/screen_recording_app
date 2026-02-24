# ScreenCast Studio — Full Implementation Plan

> **Audience:** AI developers continuing this project.
> **Goal:** Complete a modern macOS screen recording app that rivals/beats Loom in quality and UX.
> Read this document entirely before writing any code.

---

## Table of Contents

1. [Project Status](#1-project-status)
2. [Development Setup](#2-development-setup)
3. [Codebase Conventions](#3-codebase-conventions)
4. [Phase 1 — Complete the MVP](#4-phase-1--complete-the-mvp)
5. [Phase 2 — Polish & UX](#5-phase-2--polish--ux)
6. [Phase 3 — Power Features](#6-phase-3--power-features)
7. [Technical Reference](#7-technical-reference)
8. [Known Issues & Gotchas](#8-known-issues--gotchas)

---

## 1. Project Status

### What is built and working

| Module | File(s) | Status |
|---|---|---|
| Electron main + window | `src/main/index.ts` | ✅ Done |
| IPC handlers (all 4) | `src/main/ipc/*.ts` | ✅ Done |
| FFmpeg service | `src/main/services/ffmpeg.ts` | ✅ Done |
| Preload / contextBridge | `src/preload/index.ts` | ✅ Done |
| 4 Zustand stores | `src/renderer/src/stores/*.ts` | ✅ Done |
| `useScreenCapture` hook | `src/renderer/src/hooks/useScreenCapture.ts` | ✅ Done |
| `useWebcam` hook | `src/renderer/src/hooks/useWebcam.ts` | ✅ Done |
| `useRecording` hook | `src/renderer/src/hooks/useRecording.ts` | ✅ Done |
| Toolbar component | `src/renderer/src/components/studio/Toolbar/` | ✅ Done |
| PreviewStage component | `src/renderer/src/components/studio/PreviewStage/` | ✅ Done |
| WebcamOverlay component | `src/renderer/src/components/studio/WebcamOverlay/` | ✅ Done |
| SourcePicker modal | `src/renderer/src/components/studio/SourcePicker/` | ✅ Done |
| StatusBar component | `src/renderer/src/components/studio/StatusBar/` | ✅ Done |
| Studio page | `src/renderer/src/pages/Studio/` | ✅ Done |
| Design system (CSS) | `src/renderer/src/styles/globals.css` | ✅ Done |
| Build pipeline | `electron.vite.config.ts` | ✅ Done |

### What is stubbed / empty

| Module | Location | Priority |
|---|---|---|
| OffscreenCanvas compositor | New file needed | 🔴 Critical |
| Audio mixing (mic + system) | New hook needed | 🔴 Critical |
| shadcn/ui component library | `src/renderer/src/components/ui/` | 🔴 Critical |
| PermissionGate component | `src/renderer/src/components/shared/PermissionGate/` | 🔴 Critical |
| DeviceSelector component | `src/renderer/src/components/shared/DeviceSelector/` | 🟠 High |
| Settings page | `src/renderer/src/pages/Settings/` | 🟠 High |
| Export page | `src/renderer/src/pages/Export/` | 🟠 High |
| Page routing | `src/renderer/src/App.tsx` | 🟠 High |
| Keyboard shortcuts | New hook needed | 🟡 Medium |
| Drag-resize webcam pane | `Studio/index.tsx` | 🟡 Medium |
| System tray | `src/main/utils/tray.ts` | 🟡 Medium |
| FFmpeg binary | `resources/ffmpeg/ffmpeg` | 🔴 Required to run |
| Countdown animation bug | `src/renderer/src/pages/Studio/index.tsx` | 🟠 Bug fix |

---

## 2. Development Setup

### Prerequisites

```bash
# Node 20+, macOS (Apple Silicon recommended)
node --version   # must be ≥ 20
npm --version    # must be ≥ 10
```

### Install & Run

```bash
cd screen_recording_app
npm install
npm run dev      # starts Electron with Vite HMR
```

### FFmpeg Binary (required before running)

The app depends on a native `ffmpeg` binary placed at `resources/ffmpeg/ffmpeg`.

```bash
# Option 1: Homebrew (local dev only — not bundled)
brew install ffmpeg

# Option 2: Download static arm64 binary (for bundling)
# Go to https://evermeet.cx/ffmpeg/ and download the arm64 build.
# Place it at: resources/ffmpeg/ffmpeg
# Make executable:
chmod +x resources/ffmpeg/ffmpeg
```

In `package.json`, add an `extraResources` field so electron-builder bundles it:

```json
{
  "build": {
    "mac": {
      "extraResources": [
        {
          "from": "resources/ffmpeg/ffmpeg",
          "to": "ffmpeg/ffmpeg"
        }
      ]
    }
  }
}
```

### macOS Permissions

The app needs Screen Recording, Camera, and Microphone permissions.
Add these keys to `Info.plist` (or handle via `NSUserNotificationCenter` at runtime):

```xml
<key>NSCameraUsageDescription</key>
<string>ScreenCast Studio needs camera access for your webcam overlay.</string>
<key>NSMicrophoneUsageDescription</key>
<string>ScreenCast Studio needs microphone access to record your voice.</string>
```

Electron 33 on macOS 15+ requires `Info.plist` to be set in `electron-builder.yml`:

```yaml
mac:
  extendInfo:
    NSCameraUsageDescription: "ScreenCast Studio needs camera access."
    NSMicrophoneUsageDescription: "ScreenCast Studio needs microphone access."
```

---

## 3. Codebase Conventions

Read these carefully before writing any file.

### File Naming

- Components → `PascalCase/index.tsx` inside their own folder (e.g., `SourcePicker/index.tsx`)
- Hooks → `useCamelCase.ts` in `src/renderer/src/hooks/`
- Stores → `camelCaseStore.ts` in `src/renderer/src/stores/`
- IPC handlers → `src/main/ipc/topic.ts`, one file per domain

### Styling Rules

**Always use CSS variables, never hardcoded colors.**

```tsx
// ✅ Correct
className="bg-[var(--color-surface-1)] text-[var(--color-text-primary)]"

// ❌ Never do this
className="bg-zinc-900 text-white"
```

Available CSS variables (defined in `src/renderer/src/styles/globals.css`):

```
--color-brand          purple accent
--color-surface-0      deepest bg
--color-surface-1      panels/cards
--color-surface-2      elevated
--color-surface-3      hover/active
--color-border         dividers
--color-text-primary   primary text
--color-text-secondary secondary text
--color-text-muted     placeholder text
--color-rec            recording red
--color-success        green
--color-warning        orange/yellow
```

Always use `cn()` from `@/lib/utils` to compose class names:

```tsx
import { cn } from '@/lib/utils'
className={cn('base-class', condition && 'conditional-class')}
```

### Drag Region for Frameless Window

The app uses `titleBarStyle: 'hiddenInset'`. Any element that should let the user drag the window needs:

```tsx
className="drag-region"     // draggable
className="no-drag"         // clickable (inside a drag region)
```

Buttons and inputs inside a drag region MUST have `no-drag` or they will stop working.

### IPC Pattern

Never call `window.electronAPI` directly in components. Always use the typed wrappers in `src/renderer/src/lib/ipc.ts`:

```tsx
import { captureAPI, recordingAPI, exportAPI, systemAPI } from '@/lib/ipc'

// Usage:
const sources = await captureAPI.getSources()
```

To add a new IPC channel:
1. Add handler in `src/main/ipc/topic.ts`
2. Register in `src/main/index.ts`
3. Expose in `src/preload/index.ts` via `contextBridge`
4. Add typed wrapper in `src/renderer/src/lib/ipc.ts`
5. Update `src/renderer/src/env.d.ts` with the type

### Zustand Store Pattern

```typescript
import { create } from 'zustand'
import { persist } from 'zustand/middleware'  // only if persistent

interface FooState {
  value: string
  setValue: (v: string) => void
}

export const useFooStore = create<FooState>()(
  persist(   // remove persist() wrapper if the state should not persist
    (set) => ({
      value: '',
      setValue: (value) => set({ value })
    }),
    { name: 'foo-store-key' }
  )
)
```

Do NOT use `immer` middleware unless you have deeply nested state that needs mutation.

### Animations

Use `framer-motion` for all UI transitions. Avoid raw CSS transitions except for simple hover effects:

```tsx
import { motion, AnimatePresence } from 'framer-motion'

// Modal pattern:
<AnimatePresence>
  {open && (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 8 }}
      transition={{ duration: 0.18, ease: [0.25, 0.46, 0.45, 0.94] }}
    />
  )}
</AnimatePresence>
```

---

## 4. Phase 1 — Complete the MVP

Complete **all tasks in this section** before moving to Phase 2.

---

### Task 1.1 — Install shadcn/ui Components

**Why:** `src/renderer/src/components/ui/` is empty. The codebase imports shadcn components that don't exist yet.

**Steps:**

```bash
# Run from project root. shadcn will read components.json automatically.
npx shadcn@latest add button
npx shadcn@latest add dialog
npx shadcn@latest add dropdown-menu
npx shadcn@latest add separator
npx shadcn@latest add slider
npx shadcn@latest add switch
npx shadcn@latest add tooltip
npx shadcn@latest add scroll-area
npx shadcn@latest add badge
npx shadcn@latest add progress
```

**After installing**, update the `components.json` base color if the theme doesn't match. The design uses zinc/dark, which is already configured.

**⚠ Important:** shadcn components use Tailwind CSS variables like `--background`, `--foreground`. Map them to the project's existing custom variables in `globals.css`:

```css
/* Add to globals.css, inside @theme or as :root vars */
:root {
  --background: var(--color-surface-0);
  --foreground: var(--color-text-primary);
  --card: var(--color-surface-1);
  --card-foreground: var(--color-text-primary);
  --primary: var(--color-brand);
  --primary-foreground: white;
  --secondary: var(--color-surface-2);
  --secondary-foreground: var(--color-text-secondary);
  --muted: var(--color-surface-2);
  --muted-foreground: var(--color-text-muted);
  --border: var(--color-border);
  --input: var(--color-surface-2);
  --ring: var(--color-brand);
  --radius: 8px;
}
```

---

### Task 1.2 — Fix Countdown Animation Bug

**File:** `src/renderer/src/pages/Studio/index.tsx`

**Bug:** The countdown AnimatePresence reads `useRecordingStore.getState().countdown` synchronously at render time. This won't trigger re-renders — the animated number will never change.

**Fix:** Replace the direct store access in the JSX with a reactive subscription:

```tsx
// Add to StudioPage component:
const countdown = useRecordingStore((s) => s.countdown)

// Then in JSX, replace:
// useRecordingStore.getState().countdown
// with:
// countdown
```

Full corrected countdown block:

```tsx
{status === 'countdown' && (
  <motion.div
    key="countdown"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-50"
  >
    <AnimatePresence mode="wait">
      <motion.span
        key={countdown}
        initial={{ scale: 1.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.5, opacity: 0 }}
        transition={{ duration: 0.35 }}
        className="text-9xl font-bold text-white drop-shadow-2xl tabular-nums"
      >
        {countdown}
      </motion.span>
    </AnimatePresence>
  </motion.div>
)}
```

---

### Task 1.3 — PermissionGate Component

**File to create:** `src/renderer/src/components/shared/PermissionGate/index.tsx`

**Purpose:** On first launch (or after permissions are denied), show a clear onboarding screen before showing the Studio.

**What to implement:**

1. On mount, call `systemAPI.checkPermissions()` and store results in local state
2. If any permission is `'denied'` or `'not-determined'`, render the permission prompt UI
3. If all permissions are `'granted'`, render `{children}`

**Props interface:**

```tsx
interface PermissionGateProps {
  children: React.ReactNode
}
```

**UI layout:**

```
┌─────────────────────────────────────────┐
│                                         │
│   ScreenCast Studio needs access to:    │
│                                         │
│   ┌─────────────────────────────────┐   │
│   │ 📷  Camera          [Allow]     │   │
│   │     For your webcam overlay     │   │
│   ├─────────────────────────────────┤   │
│   │ 🎤  Microphone      [Allow]     │   │
│   │     To record your voice        │   │
│   ├─────────────────────────────────┤   │
│   │ 🖥   Screen Recording  [Allow]  │   │
│   │     Open System Preferences     │   │
│   └─────────────────────────────────┘   │
│                                         │
└─────────────────────────────────────────┘
```

**Notes:**
- Camera and Mic: call `systemAPI.requestCameraPermission()` / `systemAPI.requestMicPermission()` on button click, then re-check
- Screen Recording: macOS does NOT have a programmatic API to request this permission. The button should call `shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture')` via a new IPC handler
- Add `system:openScreenPrivacy` IPC handler in `src/main/ipc/system.ts`:
  ```typescript
  ipcMain.handle('system:openScreenPrivacy', () => {
    shell.openExternal(
      'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'
    )
  })
  ```
- Wrap `<App />` in `main.tsx` with `<PermissionGate>`

---

### Task 1.4 — OffscreenCanvas Compositor (Web Worker)

**Why this matters:** Currently `useRecording` records the raw `screenStream` only. The webcam overlay is just a visual preview — it is NOT included in the recorded file. This is the most critical functional gap.

**Architecture:**

```
screenStream  ──┐
                ├──▶ CompositorWorker ──▶ compositeStream ──▶ MediaRecorder
webcamStream  ──┘         (OffscreenCanvas)
```

**Files to create:**

1. `src/renderer/src/workers/compositor.worker.ts` — runs in a Web Worker
2. `src/renderer/src/hooks/useCompositor.ts` — manages the worker and returns a `compositeStream`

**Step 1: Compositor Worker** (`src/renderer/src/workers/compositor.worker.ts`)

```typescript
// The worker receives:
// - An OffscreenCanvas to draw onto
// - Two VideoFrames per animation tick: screen + webcam
// It composites them and outputs via the canvas's captureStream()

let canvas: OffscreenCanvas
let ctx: OffscreenCanvasRenderingContext2D
let screenVideo: HTMLVideoElement   // Cannot use in worker — use VideoDecoder
// Actually: use ImageBitmap messages from main thread

// Simpler approach — use a SharedArrayBuffer or postMessage with ImageBitmap

self.onmessage = (e) => {
  const { type, payload } = e.data

  if (type === 'INIT') {
    canvas = payload.canvas   // transferred OffscreenCanvas
    ctx = canvas.getContext('2d')!
    startLoop(payload.layout)
  }

  if (type === 'FRAME') {
    // payload: { screen: ImageBitmap, webcam: ImageBitmap | null, layout }
    drawFrame(payload)
  }
}

function drawFrame({ screen, webcam, layout }) {
  const { width, height, webcamStyle, webcamRect } = layout

  // Draw screen full canvas
  ctx.drawImage(screen, 0, 0, width, height)
  screen.close()

  // Draw webcam overlay
  if (webcam && webcamStyle !== 'hidden') {
    const { x, y, w, h, borderRadius } = webcamRect
    ctx.save()
    roundRect(ctx, x, y, w, h, borderRadius)
    ctx.clip()
    ctx.drawImage(webcam, x, y, w, h)
    ctx.restore()
    webcam.close()
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}
```

**Step 2: useCompositor hook** (`src/renderer/src/hooks/useCompositor.ts`)

```typescript
// This hook:
// 1. Creates an OffscreenCanvas
// 2. Spawns the compositor worker
// 3. Each rAF tick: grabs ImageBitmap from screen + webcam video elements
//    and sends FRAME message to worker
// 4. Returns compositeStream = canvas.captureStream(fps)

import { useEffect, useRef, useCallback } from 'react'
import { useCaptureStore } from '../stores/captureStore'
import { useLayoutStore } from '../stores/layoutStore'
import { useSettingsStore } from '../stores/settingsStore'

export function useCompositor() {
  const workerRef = useRef<Worker | null>(null)
  const canvasRef = useRef<OffscreenCanvas | null>(null)
  const rafRef = useRef<number>(0)
  const compositeStreamRef = useRef<MediaStream | null>(null)

  const screenVideoRef = useRef<HTMLVideoElement | null>(null)
  const webcamVideoRef = useRef<HTMLVideoElement | null>(null)

  const { screenStream, webcamStream } = useCaptureStore()
  const { webcamStyle, webcamWidth } = useLayoutStore()
  const { fps } = useSettingsStore()

  const start = useCallback((
    screenVid: HTMLVideoElement,
    webcamVid: HTMLVideoElement | null,
    width: number,
    height: number
  ): MediaStream => {
    // Create offscreen canvas at target resolution
    const canvas = new OffscreenCanvas(width, height)
    canvasRef.current = canvas

    // Spawn worker
    const worker = new Worker(
      new URL('../workers/compositor.worker.ts', import.meta.url),
      { type: 'module' }
    )
    workerRef.current = worker

    // Transfer canvas to worker
    worker.postMessage({ type: 'INIT', payload: { canvas } }, [canvas])

    // Capture stream from the (now transferred) canvas
    // We need a visible canvas for captureStream() — use a proxy canvas
    const proxyCanvas = document.createElement('canvas')
    proxyCanvas.width = width
    proxyCanvas.height = height
    const proxyCtx = proxyCanvas.getContext('2d')!

    // Animation loop: grab frames, send to worker, draw proxy
    screenVideoRef.current = screenVid
    webcamVideoRef.current = webcamVid

    const tick = async () => {
      if (!screenVid.readyState) { rafRef.current = requestAnimationFrame(tick); return }

      const screenBitmap = await createImageBitmap(screenVid)
      const webcamBitmap = webcamVid && webcamVid.readyState
        ? await createImageBitmap(webcamVid)
        : null

      const webcamRect = computeWebcamRect(width, height, webcamWidth, webcamStyle)

      worker.postMessage(
        { type: 'FRAME', payload: { screen: screenBitmap, webcam: webcamBitmap, layout: {
          width, height, webcamStyle, webcamRect
        }}},
        webcamBitmap
          ? [screenBitmap, webcamBitmap]
          : [screenBitmap]
      )

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)

    // Return the proxyCanvas stream (visible canvas for MediaRecorder)
    const stream = proxyCanvas.captureStream(fps)
    compositeStreamRef.current = stream
    return stream
  }, [webcamStyle, webcamWidth, fps])

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    workerRef.current?.terminate()
    workerRef.current = null
  }, [])

  return { start, stop, compositeStreamRef }
}

function computeWebcamRect(
  canvasW: number,
  canvasH: number,
  webcamPaneWidth: number,
  style: string
) {
  const padding = 16
  const w = webcamPaneWidth - padding * 2
  const h = style === 'circle' ? w : (w * 16) / 9
  const x = canvasW - webcamPaneWidth + padding
  const y = canvasH / 2 - h / 2
  const borderRadius = style === 'circle' ? w / 2 : style === 'phone' ? 28 : 8
  return { x, y, w, h, borderRadius }
}
```

**Step 3: Wire compositor into StudioPage**

In `src/renderer/src/pages/Studio/index.tsx`:
- Get refs to the `<video>` elements in `PreviewStage` and `WebcamOverlay`
- On `handleRecord`, call `compositor.start(screenVid, webcamVid, ...)` to get `compositeStream`
- Pass `compositeStream` (not `screenStream`) to `recording.start(compositeStream)`

To get the video element refs: add `ref` props to `PreviewStage` and `WebcamOverlay` using `React.forwardRef` and expose the video element via `useImperativeHandle`.

---

### Task 1.5 — Audio Mixing

**Files to create:** `src/renderer/src/hooks/useAudioMixer.ts`

**Purpose:** Combine mic input + system audio into a single `MediaStream` for the recorder.

```typescript
import { useCallback, useRef } from 'react'
import { useSettingsStore } from '../stores/settingsStore'

export function useAudioMixer() {
  const contextRef = useRef<AudioContext | null>(null)
  const destinationRef = useRef<MediaStreamAudioDestinationNode | null>(null)

  const { micEnabled, systemAudioEnabled, selectedMicId } = useSettingsStore()

  const createMixedAudioStream = useCallback(async (
    screenStream: MediaStream  // may contain system audio track
  ): Promise<MediaStream> => {
    const ctx = new AudioContext()
    contextRef.current = ctx
    const destination = ctx.createMediaStreamDestination()
    destinationRef.current = destination

    // System audio: Electron's desktopCapturer can capture it if you pass
    // { audio: { mandatory: { chromeMediaSource: 'desktop' } } }
    // The system audio track may already be on screenStream depending on source.
    if (systemAudioEnabled) {
      const systemAudioTracks = screenStream.getAudioTracks()
      if (systemAudioTracks.length > 0) {
        const sysSource = ctx.createMediaStreamSource(
          new MediaStream(systemAudioTracks)
        )
        sysSource.connect(destination)
      }
    }

    // Mic audio
    if (micEnabled) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({
          audio: selectedMicId
            ? { deviceId: { exact: selectedMicId } }
            : true,
          video: false
        })
        const micSource = ctx.createMediaStreamSource(micStream)
        micSource.connect(destination)
      } catch (err) {
        console.warn('Microphone access denied:', err)
      }
    }

    return destination.stream
  }, [micEnabled, systemAudioEnabled, selectedMicId])

  const destroy = useCallback(() => {
    contextRef.current?.close()
    contextRef.current = null
  }, [])

  return { createMixedAudioStream, destroy }
}
```

**Wire into recording flow** in `src/renderer/src/hooks/useRecording.ts`:

```typescript
// 1. Import and call createMixedAudioStream before start()
// 2. Combine composite video stream with audio stream:

const compositeVideoStream = compositeStream   // from useCompositor
const audioStream = await createMixedAudioStream(screenStream)

const finalStream = new MediaStream([
  ...compositeVideoStream.getVideoTracks(),
  ...audioStream.getAudioTracks()
])

const recorder = new MediaRecorder(finalStream, { mimeType: 'video/webm;codecs=vp9' })
```

**System audio note:** To capture system audio with Electron, you must request it explicitly:

```typescript
// In useScreenCapture.ts — when selecting a source, ALSO request audio:
const stream = await navigator.mediaDevices.getUserMedia({
  audio: {
    // @ts-ignore
    mandatory: {
      chromeMediaSource: 'desktop'
    }
  },
  video: {
    // @ts-ignore
    mandatory: {
      chromeMediaSource: 'desktop',
      chromeMediaSourceId: source.id
    }
  }
})
```

---

### Task 1.6 — DeviceSelector Component

**File:** `src/renderer/src/components/shared/DeviceSelector/index.tsx`

**Purpose:** Dropdown to select which microphone and camera to use.

**Props:**

```tsx
interface DeviceSelectorProps {
  kind: 'audioinput' | 'videoinput'
  value: string | null
  onChange: (deviceId: string) => void
  label: string
}
```

**Implementation:**
- On mount, call `navigator.mediaDevices.enumerateDevices()` and filter by `kind`
- Render as a `<DropdownMenu>` (shadcn/ui) inside the Toolbar
- On select, call `settingsStore.setSelectedMicId(id)` or `setSelectedCamId(id)`
- Immediately restart the mic/cam stream with the new device ID

**Integration:** Replace the plain mic/cam toggle buttons in `Toolbar/index.tsx` with dropdowns that have both a toggle and a device picker chevron.

---

### Task 1.7 — Page Routing

**Current state:** `App.tsx` only renders `<StudioPage>`. The app needs navigation between Studio, Settings, and a post-recording Export view.

**Approach:** Use simple state-based routing (no react-router needed — this is a single-window Electron app):

**File:** `src/renderer/src/App.tsx`

```tsx
import { useState } from 'react'
import { StudioPage } from './pages/Studio'
import { SettingsPage } from './pages/Settings'
import { ExportPage } from './pages/Export'

export type AppPage = 'studio' | 'settings' | 'export'

export default function App() {
  const [page, setPage] = useState<AppPage>('studio')

  return (
    <>
      {page === 'studio' && (
        <StudioPage
          onOpenSettings={() => setPage('settings')}
          onExportDone={(path) => {
            // transition to export review
            setPage('export')
          }}
        />
      )}
      {page === 'settings' && (
        <SettingsPage onClose={() => setPage('studio')} />
      )}
      {page === 'export' && (
        <ExportPage onDone={() => setPage('studio')} />
      )}
    </>
  )
}
```

Update `StudioPage` props interface to accept `onOpenSettings` and `onExportDone`.

---

### Task 1.8 — Settings Page

**File:** `src/renderer/src/pages/Settings/index.tsx`

**Props:** `{ onClose: () => void }`

**Sections to implement:**

```
┌─────────────────────────────────────────────────────┐
│ ← Back    Settings                                  │
├─────────────────────────────────────────────────────┤
│                                                     │
│  Recording                                          │
│  ┌──────────────────────────────────────────────┐   │
│  │ Quality     ○ Lossless  ● High  ○ Balanced  │   │
│  │ Frame Rate  [  60 fps ▾  ]                  │   │
│  │ Countdown   [●] On  3 seconds               │   │
│  └──────────────────────────────────────────────┘   │
│                                                     │
│  Audio                                              │
│  ┌──────────────────────────────────────────────┐   │
│  │ Microphone    [●] Enabled  [MacBook Pro M... ▾] │
│  │ System Audio  [●] Enabled                   │   │
│  └──────────────────────────────────────────────┘   │
│                                                     │
│  Camera                                             │
│  ┌──────────────────────────────────────────────┐   │
│  │ Device   [FaceTime HD Camera ▾]             │   │
│  │ Style    [Phone ▾]                          │   │
│  └──────────────────────────────────────────────┘   │
│                                                     │
└─────────────────────────────────────────────────────┘
```

- Read all values from `settingsStore` and `layoutStore`
- Write back via their setters
- Use shadcn `Switch` for toggles, `Select` for dropdowns
- Animate the page sliding in from the right using Framer Motion

---

### Task 1.9 — Export Page

**File:** `src/renderer/src/pages/Export/index.tsx`

**Purpose:** Shown after recording stops, while FFmpeg processes. Then shows success state with file info.

**Props:** `{ onDone: () => void }`

**States to handle:**

1. **Processing** — show animated progress bar, FFmpeg progress %
2. **Success** — show file info (path, size, duration), action buttons
3. **Error** — show error message with retry option

**Wire-up:** In `useRecording.ts`, emit progress events to `recordingStore` so the Export page can read them. Add `exportProgress: number` to `recordingStore`.

```
┌─────────────────────────────────────────────────────┐
│                                                     │
│   Processing your recording…                        │
│                                                     │
│   ████████████████░░░░░░░░░░  68%                  │
│   Encoding with Apple Silicon · hevc_videotoolbox   │
│                                                     │
│   ─────────────────────────────────────────────     │
│                                                     │
│   ✓  Saved to: ~/Movies/screencast-2026-02-24.mp4  │
│      Duration: 4m 23s  ·  File size: 128 MB         │
│                                                     │
│   [  Open File  ]   [  Show in Finder  ]            │
│   [         Record Another          ]               │
│                                                     │
└─────────────────────────────────────────────────────┘
```

Add two new IPC handlers to support the Export page:

```typescript
// src/main/ipc/export.ts — add:
ipcMain.handle('export:openFile', (_event, filePath: string) => {
  shell.openPath(filePath)
})

ipcMain.handle('export:showInFinder', (_event, filePath: string) => {
  shell.showItemInFolder(filePath)
})
```

---

## 5. Phase 2 — Polish & UX

Complete these after all Phase 1 tasks pass basic testing.

---

### Task 2.1 — Drag-Resize Webcam Pane

**File:** `src/renderer/src/pages/Studio/index.tsx`

Add a drag handle between the PreviewStage and WebcamOverlay panels:

```tsx
// Between the two panels, insert a resize handle div:
<div
  className="w-1 cursor-col-resize bg-transparent hover:bg-[var(--color-border)] transition-colors group relative"
  onMouseDown={handleResizeStart}
>
  <div className="absolute inset-y-0 -inset-x-2" /> {/* wider hit area */}
</div>
```

Track drag with `onMouseMove` on `window` while `isResizing` is true. Clamp `webcamWidth` between 160px and 360px. Call `layoutStore.setWebcamWidth(newWidth)` on each move event.

---

### Task 2.2 — Keyboard Shortcuts

**File to create:** `src/renderer/src/hooks/useKeyboardShortcuts.ts`

Mount this hook at the `StudioPage` level.

| Key | Action |
|---|---|
| `Space` | Toggle record / pause |
| `Escape` | Stop recording |
| `Cmd+Shift+R` | Start recording |
| `Cmd+,` | Open settings |

```typescript
import { useEffect } from 'react'

export function useKeyboardShortcuts(handlers: {
  onRecord: () => void
  onPause: () => void
  onResume: () => void
  onStop: () => void
  onOpenSettings: () => void
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return  // skip form inputs

      if (e.code === 'Space') {
        e.preventDefault()
        // Toggle record/pause/resume based on current status
      }
      if (e.code === 'Escape') handlers.onStop()
      if (e.metaKey && e.shiftKey && e.code === 'KeyR') handlers.onRecord()
      if (e.metaKey && e.key === ',') handlers.onOpenSettings()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handlers])
}
```

---

### Task 2.3 — Audio Waveform Visualizer in StatusBar

**File:** `src/renderer/src/components/studio/StatusBar/index.tsx`

Use `AnalyserNode` from Web Audio API to draw a live waveform:

```typescript
// Setup:
const analyser = audioContext.createAnalyser()
analyser.fftSize = 256
micSource.connect(analyser)

// In a rAF loop:
const data = new Uint8Array(analyser.frequencyBinCount)
analyser.getByteFrequencyData(data)
// draw bars onto a <canvas> element
```

The waveform canvas should be ~120px wide × 24px tall, placed in the StatusBar between the timer and quality label.

---

### Task 2.4 — System Tray Integration

**File to create:** `src/main/utils/tray.ts`

```typescript
import { Tray, Menu, nativeImage, app } from 'electron'
import { join } from 'path'

let tray: Tray | null = null

export function createTray(win: BrowserWindow) {
  const icon = nativeImage.createFromPath(join(__dirname, '../../resources/tray-icon.png'))
  tray = new Tray(icon.resize({ width: 16, height: 16 }))

  const updateMenu = (isRecording: boolean) => {
    tray!.setContextMenu(Menu.buildFromTemplate([
      { label: isRecording ? '● Recording' : 'ScreenCast Studio', enabled: false },
      { type: 'separator' },
      { label: isRecording ? 'Stop Recording' : 'Start Recording', click: () => {
        win.webContents.send('tray:toggleRecording')
      }},
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() }
    ]))
  }

  updateMenu(false)

  // Let renderer update tray state via IPC:
  ipcMain.on('tray:setRecording', (_e, isRecording: boolean) => {
    tray!.setTitle(isRecording ? '⏺' : '')
    updateMenu(isRecording)
  })
}
```

Create a 16×16 PNG tray icon at `resources/tray-icon.png` (use a simple circle or camera icon).

---

### Task 2.5 — Improved Source Picker UX

Improve `SourcePicker/index.tsx`:
- Add a **search/filter** text input above the grid
- Show app icon (from `source.appIcon`) next to the source name
- Add a third tab **"Browser Tabs"** — detect Chrome/Safari windows and list them separately
- Highlight the currently selected source with a brand-colored ring
- Auto-refresh sources every 2s when the picker is open (new windows may appear)

---

## 6. Phase 3 — Power Features

Start these only after Phase 1 and 2 are complete and tested.

---

### Task 3.1 — Annotation Layer

**Files to create:**
- `src/renderer/src/components/studio/AnnotationLayer/index.tsx`
- `src/renderer/src/stores/annotationStore.ts`

An SVG overlay rendered on top of PreviewStage. Tools:

| Tool | Description |
|---|---|
| Pen | Freehand draw with smooth bezier curves |
| Arrow | Click + drag to draw an arrow |
| Rectangle | Highlight a region |
| Text | Click to place a text label |
| Spotlight | Dim everything except cursor area |
| Eraser | Erase drawn elements |

All annotations are ephemeral — they appear during recording and are baked into the composited video via the Canvas compositor.

**Integration with compositor:** The AnnotationLayer sends its current SVG snapshot to the compositor worker on each frame. The worker renders the SVG bitmap on top of the screen frame.

---

### Task 3.2 — Pre-Export Trim Editor

**File:** `src/renderer/src/pages/Export/TrimEditor.tsx`

A timeline scrubber that lets the user cut the beginning and end of the recording before exporting.

```
[  0:00 ──┤████████████████████████████┤── 4:23  ]
           ↑ in-point                   ↑ out-point
```

Implementation:
- Use a `<video>` element to preview the raw webm
- Drag handles for in/out points
- On export, pass `-ss {inTime} -to {outTime}` to FFmpeg args

---

### Task 3.3 — Virtual Webcam Background

**File:** `src/renderer/src/components/studio/WebcamOverlay/BackgroundPicker.tsx`

Options:
1. **None** — raw webcam feed
2. **Blur** — apply CSS `filter: blur(12px)` to a cloned background layer
3. **Solid color** — picker for background fill
4. **Image** — drag-drop or file-pick a custom background

For blur/image: use MediaPipe Selfie Segmentation (WASM) to segment the person from the background in real-time, then composite with chosen background.

---

### Task 3.4 — Chapter Markers

**File:** `src/renderer/src/stores/recordingStore.ts` — add `chapters` array

```typescript
interface Chapter {
  timestampMs: number
  label: string
}
```

In the StatusBar, add a `[+ Chapter]` button that appends `{ timestampMs: elapsedMs, label: 'Chapter N' }`.

On export, generate a YouTube chapter description string:
```
00:00 Introduction
01:24 Main Topic
03:45 Conclusion
```

Copy to clipboard after export.

---

## 7. Technical Reference

### Key Dependencies

| Package | Version | Purpose |
|---|---|---|
| `electron` | `^33` | macOS app runtime |
| `electron-vite` | `^3` | Build tool |
| `react` | `^19` | UI framework |
| `framer-motion` | `^11` | Animations |
| `zustand` | `^5` | State management |
| `tailwindcss` | `^4` | Utility CSS |
| `lucide-react` | `^0.460` | Icons |
| `clsx` + `tailwind-merge` | latest | Class name utility |

### IPC Channels Reference

| Channel | Direction | Description |
|---|---|---|
| `capture:getSources` | renderer → main | Get desktop sources list |
| `capture:getAudioSources` | renderer → main | Get audio devices |
| `recording:saveTmp` | renderer → main | Save webm buffer to temp file |
| `recording:getTmpPath` | renderer → main | Get current temp file path |
| `export:process` | renderer → main | Encode webm → mp4 via FFmpeg |
| `export:progress` | main → renderer | FFmpeg encoding progress (0-100) |
| `export:save` | renderer → main | Open save dialog |
| `system:checkPermissions` | renderer → main | Get screen/cam/mic permission status |
| `system:requestCameraPermission` | renderer → main | Request camera access |
| `system:requestMicPermission` | renderer → main | Request mic access |
| `system:openScreenPrivacy` | renderer → main | Open System Settings |
| `system:getVersion` | renderer → main | App version string |
| `tray:toggleRecording` | main → renderer | Tray menu triggered toggle |
| `tray:setRecording` | renderer → main | Update tray state |

### CSS Design Tokens

```css
/* Surfaces */
--color-surface-0   /* #0a0a0a  — app background */
--color-surface-1   /* #151515  — panel/sidebar  */
--color-surface-2   /* #1e1e1e  — card/button    */
--color-surface-3   /* #252525  — hover state     */
--color-border      /* #2e2e2e  — dividers        */

/* Text */
--color-text-primary    /* near-white */
--color-text-secondary  /* gray       */
--color-text-muted      /* dark gray  */

/* Accent */
--color-brand    /* purple/blue  */
--color-rec      /* recording red */
--color-success  /* green         */
--color-warning  /* orange        */
```

### Vite Path Aliases

```typescript
// In renderer code, use:
import { foo } from '@/lib/utils'
import { useFoo } from '@/hooks/useFoo'
import { FooStore } from '@/stores/fooStore'

// @ resolves to src/renderer/src/
```

### Building for Production

```bash
# Build all three bundles (main, preload, renderer)
npm run build

# Type-check only
npm run typecheck
```

---

## 8. Known Issues & Gotchas

### 1. OffscreenCanvas + captureStream

`OffscreenCanvas.captureStream()` is not available in all contexts. After transferring an `OffscreenCanvas` to a worker, you cannot call `captureStream()` on it. **Use a visible `<canvas>` element in the renderer thread** and have the worker post `ImageBitmap` frames back, then draw them on the visible canvas. Use `visibleCanvas.captureStream(fps)` for MediaRecorder.

**Revised compositor architecture:**
```
Worker: draws frames on OffscreenCanvas, posts back ImageBitmap
Renderer: receives ImageBitmap, draws on visible <canvas>
MediaRecorder: records visibleCanvas.captureStream(fps)
```

### 2. MediaRecorder + Electron

Electron's Chromium supports `video/webm;codecs=vp9` and `video/webm;codecs=h264`. **Do not use** `video/mp4` — it's not supported by MediaRecorder in Chromium. Always record to webm and use FFmpeg for the final mp4 conversion.

### 3. System Audio Capture on macOS

macOS does **not** expose system audio to apps by default. Options:
- Use a virtual audio driver like **BlackHole** (free) — instruct users to install it
- In Electron, when selecting a screen source, set `chromeMediaSource: 'desktop'` in BOTH video and audio constraints
- The captured audio may only work for the selected window/screen, not globally

### 4. desktopCapturer in Electron 33

`desktopCapturer.getSources()` must be called from the **main process** (which is already correctly implemented in `src/main/ipc/capture.ts`). It cannot be called from the renderer directly.

### 5. Webcam Mirror

The webcam feed appears mirrored in the preview (expected for a "selfie" view). However, in the **recorded output**, it should also be mirrored so the viewer sees natural left/right orientation. Apply `transform: scaleX(-1)` in the compositor's `drawImage` call:

```typescript
ctx.save()
ctx.translate(x + w, y)
ctx.scale(-1, 1)
ctx.drawImage(webcam, 0, 0, w, h)
ctx.restore()
```

### 6. Zustand `persist` and MediaStream

`captureStore.ts` holds `MediaStream` objects. These are live browser objects that **cannot be serialized** to localStorage. The `captureStore` correctly does NOT use `persist`. Never add `persist` to it.

### 7. Timer Drift in useRecording

The current timer implementation uses `setInterval(250ms)` and accumulates elapsed time. This causes drift over long recordings. Replace with a timestamp-diff approach:

```typescript
// Store the absolute start timestamp
const startTimestamp = Date.now()

// On each interval tick:
setElapsedMs(Date.now() - startTimestamp)
// (adjusting for total paused duration)
```

Track `totalPausedMs` as a ref, increment it when resuming by `(Date.now() - pauseStartTime)`.

### 8. FFmpeg Binary Permissions

After downloading the ffmpeg binary, ensure it is executable:

```bash
chmod +x resources/ffmpeg/ffmpeg
xattr -d com.apple.quarantine resources/ffmpeg/ffmpeg  # remove macOS quarantine
```

Without the `xattr` step, macOS Gatekeeper will block it from running.

### 9. Tailwind v4 and shadcn/ui Compatibility

shadcn/ui components are designed for Tailwind v3. When running with Tailwind v4, some utility classes may differ. After installing shadcn components, check for any broken utility classes (especially `ring-offset-*`, `decoration-*`). The fix is to add compatibility shims or update the generated shadcn component code to use v4 equivalents.

---

*Document version: 1.0 — Last updated 2026-02-24*
