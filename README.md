# ScreenCast Studio

Open source macOS screen recording app with webcam overlay, microphone/system audio capture, trim editor, and MP4 export.

This project is built with Electron, Vite, React, TypeScript, and FFmpeg, and is designed for creators, developers, educators, and teams who need a modern screen recorder for demos, tutorials, product walkthroughs, and presentation videos.

## Screenshot

Add your app screenshot at `docs/screenshots/studio.png` and GitHub will render it here:

![ScreenCast Studio screenshot](docs/screenshots/studio.jpg)

## Why This App (and Who Should Find It)

If you are searching for any of these, this project is likely relevant:

- macOS screen recorder with webcam overlay
- open source Loom alternative
- Electron screen recording app
- screen recorder for coding tutorials
- screen recorder for product demos and walkthroughs
- desktop recording app with mic + system audio
- screen capture app with MP4 export and trimming

## Features

- Screen recording for display/window/tab sources (via Electron `desktopCapturer`)
- Webcam overlay with multiple styles (`phone`, `circle`, `minimal`, `hidden`)
- Microphone input selection
- Optional system audio capture (depends on macOS setup)
- Recording countdown (3 seconds)
- Keyboard shortcuts for record/pause/resume/stop/settings
- Live status bar with timer, mic meter, quality/FPS, file size estimate
- Chapter markers during recording
- Review + trim editor before export
- MP4 export with FFmpeg
- Hardware-accelerated HEVC on Apple Silicon (`hevc_videotoolbox`) with H.264 fallback
- Save/open/show-in-Finder export flow

## Current Status

Early-stage but functional. Core recording, export, trim, settings, and UI flows are implemented.

Expect active changes while the project moves toward a polished open source release.

## Tech Stack

- Electron 33
- Vite 6 + `electron-vite`
- React 19 + TypeScript
- Tailwind CSS v4
- Zustand
- Framer Motion
- FFmpeg (bundled local binary)

## Platform Support

- macOS (primary target)
- Apple Silicon is the best-supported path for hardware HEVC export
- Other platforms are not currently documented/tested in this repo

## Quick Start (Development)

### 1. Install dependencies

```bash
npm install
```

### 2. Add FFmpeg binary (required)

The app expects a local FFmpeg binary at:

```bash
resources/ffmpeg/ffmpeg
```

Options:

- Use Homebrew for local dev (`brew install ffmpeg`) and copy/link a binary into `resources/ffmpeg/ffmpeg`
- Download a static macOS binary (arm64) and place it in `resources/ffmpeg/ffmpeg`

Then make it executable:

```bash
chmod +x resources/ffmpeg/ffmpeg
```

### 3. Run the app

```bash
npm run dev
```

## Build

```bash
npm run build
```

Build output is configured through `electron-builder` and written to `dist/`.

## macOS Permissions Required

This app needs:

- Screen Recording permission
- Camera permission (for webcam overlay)
- Microphone permission

If capture fails, check macOS System Settings permissions first.

## Keyboard Shortcuts

- `Cmd + Shift + R`: Start recording
- `Space`: Record / Pause / Resume (context aware)
- `Esc`: Stop recording (while recording/paused)
- `Cmd + ,`: Open settings

## Export Pipeline (Searchable / Technical)

ScreenCast Studio records in-app, then processes export with FFmpeg to produce a shareable MP4:

- FFmpeg hardware encode: `hevc_videotoolbox` (Apple Silicon / macOS)
- Fallback encode: `libx264`
- AAC audio
- `+faststart` for web/video platform friendliness
- Trim start/end support before export

This makes the project useful for people searching for:

- FFmpeg MP4 export in Electron
- `hevc_videotoolbox` screen recording app
- MP4 screen recorder with trim editor

## Project Structure

- `/src/main` Electron main process + IPC handlers
- `/src/preload` context bridge API
- `/src/renderer` React UI (Studio, Export, Settings)
- `/resources/ffmpeg` local FFmpeg binary
- `/docs/ARCHITECTURE.md` architecture overview
- `/docs/IMPLEMENTATION_PLAN.md` roadmap and implementation details

## Open Source Notes

Before publishing publicly, you should add:

- `LICENSE` (MIT is common for Electron apps, but choose what fits your goals)
- Screenshots/GIFs for the Studio and Export screens (for example: `docs/screenshots/studio.png`)
- A short roadmap in Issues or Projects
- Contribution guidelines (`CONTRIBUTING.md`) if you want outside PRs

## Contributing

Issues and pull requests are welcome. If you report a bug, include:

- macOS version
- Apple Silicon or Intel Mac
- Repro steps
- Whether Screen Recording / Camera / Microphone permissions were granted
- FFmpeg binary source/version (if custom)

## Scripts

- `npm run dev` - Run Electron + Vite in development
- `npm run build:code` - Build app code
- `npm run build` - Build code and package macOS app directory
- `npm run dist` - Alias of `build`
- `npm run preview` - Preview build
- `npm run typecheck` - TypeScript type check
- `npm run lint` - ESLint

## Related Search Terms (for discoverability)

Open source screen recorder for macOS, screen recorder with webcam overlay, Loom alternative for developers, tutorial video recorder desktop app, product demo recorder Electron, React Electron screen capture app, screen + webcam + mic recorder, MP4 screen recorder with FFmpeg.
