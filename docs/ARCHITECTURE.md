# ScreenCast Studio — Architecture Design

> A modern macOS screen recording app built with Electron + Vite + React.
> Think Google Meet screen sharing meets a polished presentation recorder — better than Loom.

---

## Tech Stack

| Layer        | Technology                          | Purpose                              |
| ------------ | ----------------------------------- | ------------------------------------ |
| Runtime      | Electron 33+                        | macOS app shell, native APIs         |
| Build        | Vite 6 + `electron-vite`            | Fast bundling, HMR in dev            |
| UI Framework | React 19 + TypeScript               | Component model                      |
| UI Library   | shadcn/ui + Radix UI                | Accessible, composable primitives    |
| Styling      | TailwindCSS v4                      | Utility-first, design tokens         |
| State        | Zustand                             | Lightweight global state             |
| Capture      | `desktopCapturer` + WebRTC          | Screen + audio capture               |
| Encoding     | `ffmpeg` (native via child_process) | High-quality MP4/WebM output         |
| Animations   | Framer Motion                       | Smooth transitions                   |

---

## Project Structure

```
screen_recording_app/
├── src/
│   ├── main/                         # Electron main process
│   │   ├── index.ts                  # App entry, BrowserWindow setup
│   │   ├── ipc/
│   │   │   ├── capture.ts            # desktopCapturer IPC handlers
│   │   │   ├── recording.ts          # Start/stop/pause recording
│   │   │   ├── export.ts             # FFmpeg post-processing
│   │   │   └── system.ts             # Permissions, audio devices
│   │   ├── services/
│   │   │   ├── ffmpeg.ts             # FFmpeg wrapper (native binary)
│   │   │   └── permissions.ts        # macOS Screen Recording permission
│   │   └── utils/
│   │       └── windowManager.ts      # Multi-window management
│   │
│   ├── preload/
│   │   └── index.ts                  # contextBridge API surface
│   │
│   └── renderer/                     # Vite + React app
│       ├── src/
│       │   ├── main.tsx              # React root
│       │   ├── App.tsx               # Router + layout shell
│       │   │
│       │   ├── pages/
│       │   │   ├── Studio/           # Main recording studio page
│       │   │   ├── Export/           # Export progress + settings
│       │   │   └── Settings/         # App preferences
│       │   │
│       │   ├── components/
│       │   │   ├── ui/               # shadcn/ui generated components
│       │   │   ├── studio/
│       │   │   │   ├── SourcePicker/     # Window/tab/screen selector modal
│       │   │   │   ├── PreviewStage/     # Main canvas composite view
│       │   │   │   ├── WebcamOverlay/    # Vertical phone-style camera pane
│       │   │   │   ├── Toolbar/          # Top bar controls
│       │   │   │   ├── StatusBar/        # Timer, waveform, quality info
│       │   │   │   └── AnnotationLayer/  # Draw/highlight overlay (phase 2)
│       │   │   └── shared/
│       │   │       ├── PermissionGate/   # macOS permission prompts
│       │   │       └── DeviceSelector/   # Mic/cam dropdown
│       │   │
│       │   ├── hooks/
│       │   │   ├── useScreenCapture.ts   # desktopCapturer stream
│       │   │   ├── useWebcam.ts          # getUserMedia webcam
│       │   │   ├── useAudioMixer.ts      # Mix system audio + mic
│       │   │   ├── useRecording.ts       # MediaRecorder orchestration
│       │   │   └── useExport.ts          # IPC to FFmpeg pipeline
│       │   │
│       │   ├── stores/
│       │   │   ├── captureStore.ts       # Selected source, stream refs
│       │   │   ├── recordingStore.ts     # Recording state machine
│       │   │   ├── settingsStore.ts      # Persisted user preferences
│       │   │   └── layoutStore.ts        # Webcam position/size/style
│       │   │
│       │   ├── lib/
│       │   │   ├── ipc.ts                # Typed IPC client wrappers
│       │   │   └── utils.ts              # shadcn cn() helper
│       │   │
│       │   └── styles/
│       │       └── globals.css           # TailwindCSS + CSS variables
│       │
│       └── index.html
│
├── resources/
│   └── ffmpeg/                       # Bundled ffmpeg binaries (arm64)
│
├── ARCHITECTURE.md
├── electron.vite.config.ts
├── tailwind.config.ts
├── components.json                   # shadcn config
└── package.json
```

---

## Architecture Layers

```
┌─────────────────────────────────────────────────────────┐
│                    RENDERER PROCESS                      │
│  React + Vite + shadcn/ui + Tailwind + Zustand          │
│                                                          │
│  ┌──────────┐  ┌───────────┐  ┌──────────────────────┐ │
│  │ Studio   │  │  Export   │  │     Settings          │ │
│  │  Page    │  │   Page    │  │      Page             │ │
│  └──────────┘  └───────────┘  └──────────────────────┘ │
│        │              │                  │               │
│  ┌─────▼──────────────▼──────────────────▼────────────┐ │
│  │              Zustand Stores                         │ │
│  │  captureStore | recordingStore | settingsStore      │ │
│  └────────────────────────┬────────────────────────────┘ │
│                           │ window.electronAPI            │
└───────────────────────────┼─────────────────────────────┘
                            │ contextBridge (IPC)
┌───────────────────────────┼─────────────────────────────┐
│                    MAIN PROCESS                          │
│                           │                              │
│  ┌────────────────────────▼────────────────────────────┐│
│  │                  IPC Handlers                        ││
│  │  capture | recording | export | system              ││
│  └───────────┬──────────────────────────────────────────┘│
│              │                                           │
│  ┌───────────▼──────────┐  ┌────────────────────────┐  │
│  │  desktopCapturer     │  │  FFmpeg Service        │  │
│  │  (screen sources)    │  │  (encode/mux/export)   │  │
│  └──────────────────────┘  └────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

---

## UI Layout — Studio Page

```
┌─────────────────────────────────────────────────────────────┐
│ ●  ●  ●   ScreenCast Studio                    [–] [□] [×] │
├─────────────────────────────────────────────────────────────┤
│ TOOLBAR                                                      │
│  [⊞ Choose Source ▾]  [🎤 Mic ▾]  [📷 Cam ▾]  [●  REC]  │
├───────────────────────────────────────┬─────────────────────┤
│                                       │                     │
│                                       │   ┌─────────────┐  │
│   MAIN PREVIEW STAGE                  │   │             │  │
│                                       │   │             │  │
│   (Live composite canvas of           │   │   WEBCAM    │  │
│    selected source — browser tab,     │   │   OVERLAY   │  │
│    app window, or full screen)        │   │             │  │
│                                       │   │  9:16 ratio │  │
│   ← drag-resize boundary →           │   │  rounded    │  │
│                                       │   │  corners    │  │
│                                       │   │             │  │
│                                       │   └─────────────┘  │
│                                       │   [○ Style ▾]      │
├───────────────────────────────────────┴─────────────────────┤
│ STATUS BAR                                                   │
│  ⏺  00:04:23   ━━━━━━━━━━━━━━━━━░░░░░  4K · 60fps · ~2GB  │
└─────────────────────────────────────────────────────────────┘
```

### Webcam Overlay Styles (user-selectable)

| Style     | Description                                 |
| --------- | ------------------------------------------- |
| `phone`   | Vertical 9:16, rounded like an iPhone, shadow |
| `circle`  | Circular crop, floating                     |
| `minimal` | Flat corner inset, no chrome                |
| `hidden`  | Camera off                                  |

---

## Recording Pipeline

```
desktopCapturer.getSources()
        │
        ▼
navigator.mediaDevices.getUserMedia({ video: sourceId })   ← screen stream
        +
navigator.mediaDevices.getUserMedia({ video: true })       ← webcam stream
        +
navigator.mediaDevices.getUserMedia({ audio: true })       ← mic stream
        │
        ▼
  OffscreenCanvas compositor (Web Workers)
  ┌──────────────────────────────────────┐
  │  draw screen frame                   │
  │  draw webcam overlay (positioned)    │
  │  draw annotation layer (phase 2)     │
  └──────────────────────────────────────┘
        │
        ▼
  MediaRecorder (video/webm;codecs=vp9)
  → chunks[] → Blob → ArrayBuffer
        │
        ▼ IPC: ipcRenderer.invoke('export:process')
        │
        ▼
  FFmpeg (native, arm64 binary)
  → input.webm → output.mp4
     -c:v hevc_videotoolbox  (Apple Silicon GPU encoder)
     -q:v 60                 (near-lossless quality)
     -movflags faststart     (web-optimized)
```

> **Quality note:** `hevc_videotoolbox` uses the Apple Silicon media engine for near-lossless
> quality at small file sizes — significantly better output than Loom's compressed pipeline.

---

## State Machine — Recording

```
IDLE
  │ click REC
  ▼
COUNTDOWN (3, 2, 1...)
  │
  ▼
RECORDING ──── click PAUSE ──→ PAUSED
  │                                │
  │ ◄───────── click RESUME ───────┘
  │
  │ click STOP
  ▼
PROCESSING (FFmpeg encoding)
  │
  ▼
EXPORT (save dialog → file written)
  │
  ▼
IDLE
```

---

## IPC Contract (Renderer → Main)

```typescript
// window.electronAPI — exposed via contextBridge in preload/index.ts
interface ElectronAPI {
  capture: {
    getSources(): Promise<DesktopSource[]>
    getAudioSources(): Promise<AudioDevice[]>
  }
  recording: {
    start(options: RecordingOptions): Promise<void>
    pause(): Promise<void>
    resume(): Promise<void>
    stop(): Promise<{ tmpPath: string }>
  }
  export: {
    process(tmpPath: string, opts: ExportOptions): Promise<void>
    onProgress(cb: (pct: number) => void): void
    save(outputPath: string): Promise<string> // opens save dialog
  }
  system: {
    checkPermissions(): Promise<PermissionStatus>
    requestPermissions(): Promise<void>
    getVersion(): string
  }
}
```

---

## Key Design Decisions

| Decision          | Choice                          | Reason                                    |
| ----------------- | ------------------------------- | ----------------------------------------- |
| Compositor        | OffscreenCanvas in Web Worker   | Non-blocking, smooth 60fps                |
| Video encoder     | `hevc_videotoolbox` via FFmpeg  | Apple Silicon GPU, near-lossless quality  |
| State management  | Zustand (not Redux)             | Simple, no boilerplate                    |
| Design tokens     | CSS variables + Tailwind v4     | Native dark mode, easy theming            |
| IPC security      | `contextBridge` only            | No `nodeIntegration` in renderer          |
| Window chrome     | `titleBarStyle: 'hiddenInset'`  | macOS native traffic lights               |
| Temp storage      | `app.getPath('temp')`           | Auto-cleaned by OS                        |
| Theme             | Dark-first                      | Studio/recording apps live in dark mode   |

---

## Implementation Phases

### Phase 1 — Core MVP
- [ ] Electron + `electron-vite` scaffold with React + TypeScript
- [ ] Screen source picker (windows, tabs, full screen)
- [ ] Webcam overlay pane (phone vertical style)
- [ ] OffscreenCanvas compositor (Web Worker)
- [ ] MediaRecorder → WebM capture
- [ ] FFmpeg export → MP4 (Apple Silicon GPU encoder)
- [ ] shadcn/ui + Tailwind v4 design system, dark-first theme

### Phase 2 — Polish
- [ ] Multiple webcam frame styles (phone, circle, minimal)
- [ ] Drag-resize webcam pane
- [ ] Audio levels waveform in status bar
- [ ] Countdown overlay before recording starts
- [ ] Keyboard shortcuts (Space to pause, Esc to stop)
- [ ] System tray with recording indicator dot

### Phase 3 — Power Features
- [ ] Annotation layer (draw/highlight while recording)
- [ ] Virtual backgrounds for webcam
- [ ] Trim editor before export
- [ ] Chapter markers / timestamps
- [ ] Resolution/FPS/bitrate settings panel
- [ ] Direct YouTube upload integration

---

## Dependencies

### Core
```json
{
  "electron": "^33.0.0",
  "electron-vite": "^2.0.0",
  "react": "^19.0.0",
  "react-dom": "^19.0.0",
  "typescript": "^5.6.0"
}
```

### UI
```json
{
  "tailwindcss": "^4.0.0",
  "@tailwindcss/vite": "^4.0.0",
  "framer-motion": "^11.0.0",
  "lucide-react": "^0.460.0",
  "class-variance-authority": "^0.7.0",
  "clsx": "^2.1.0",
  "tailwind-merge": "^2.5.0"
}
```

### State & Utilities
```json
{
  "zustand": "^5.0.0",
  "immer": "^10.0.0"
}
```
