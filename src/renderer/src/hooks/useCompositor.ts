import { useCallback, useRef } from 'react'
import { useLayoutStore, type WebcamStyle } from '../stores/layoutStore'
import { useSettingsStore, type VideoFrameTheme } from '../stores/settingsStore'
import { useAnnotationStore, type AnnotationElement, type AnnotationPoint } from '../stores/annotationStore'

interface StartCompositorArgs {
  canvas: HTMLCanvasElement
  screenVideo: HTMLVideoElement
  webcamVideo: HTMLVideoElement | null
}

const OUTPUT_CANVAS_W = 1920
const OUTPUT_CANVAS_H = 1080

export function useCompositor() {
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const outputStreamRef = useRef<MediaStream | null>(null)

  const { fps } = useSettingsStore()

  const stop = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    outputStreamRef.current?.getTracks().forEach((track) => track.stop())
    outputStreamRef.current = null
  }, [])

  const start = useCallback(
    ({ canvas, screenVideo, webcamVideo }: StartCompositorArgs): MediaStream => {
      stop()

      const sourceW = screenVideo.videoWidth || 1920
      const sourceH = screenVideo.videoHeight || 1080
      const initialLayout = useLayoutStore.getState()
      const frameLayout = computeFrameLayout(
        sourceW,
        sourceH,
        initialLayout.webcamWidth,
        initialLayout.webcamStyle,
        initialLayout.webcamHeightScale
      )

      canvas.width = frameLayout.canvas.w
      canvas.height = frameLayout.canvas.h

      const ctx = canvas.getContext('2d', { alpha: false })
      if (!ctx) {
        throw new Error('Failed to get 2D canvas context for compositor')
      }

      const draw = () => {
        if (screenVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return

        const layout = useLayoutStore.getState()
        const { videoFrameTheme, videoGradientStart, videoGradientEnd } = useSettingsStore.getState()
        const palette = getCompositorPalette(videoFrameTheme, videoGradientStart, videoGradientEnd)
        const frameLayout = computeFrameLayout(
          sourceW,
          sourceH,
          layout.webcamWidth,
          layout.webcamStyle,
          layout.webcamHeightScale
        )

        // Background for the recorded composition (dark/light selectable)
        const bgGradient = ctx.createLinearGradient(0, 0, frameLayout.canvas.w, frameLayout.canvas.h)
        bgGradient.addColorStop(0, palette.backdropStart)
        bgGradient.addColorStop(1, palette.backdropEnd)
        ctx.fillStyle = bgGradient
        ctx.fillRect(0, 0, frameLayout.canvas.w, frameLayout.canvas.h)

        const shell = {
          x: frameLayout.screenPane.x,
          y: frameLayout.screenPane.y,
          w: frameLayout.sidebar.x + frameLayout.sidebar.w - frameLayout.screenPane.x,
          h: frameLayout.screenPane.h
        }
        const shellRadius = Math.round(Math.max(14, shell.h * 0.018))

        // App-like shell panel behind screen + webcam pane
        ctx.save()
        ctx.shadowColor = palette.shellShadow
        ctx.shadowBlur = Math.max(18, shell.h * 0.04)
        ctx.shadowOffsetY = Math.max(6, shell.h * 0.012)
        ctx.fillStyle = palette.shellFill
        roundRectPath(ctx, shell.x, shell.y, shell.w, shell.h, shellRadius)
        ctx.fill()
        ctx.restore()

        // Unified shell stroke helps the screen + webcam feel like one card.
        ctx.save()
        ctx.strokeStyle = palette.shellStroke
        ctx.lineWidth = 1
        roundRectPath(ctx, shell.x + 0.5, shell.y + 0.5, shell.w - 1, shell.h - 1, shellRadius)
        ctx.stroke()
        ctx.restore()

        // Screen content with rounded corners and padding
        const pad = Math.round(Math.max(10, frameLayout.screenContent.h * 0.014))
        const screenRadius = Math.round(Math.max(10, frameLayout.screenContent.h * 0.012))
        const sc = {
          x: frameLayout.screenContent.x + pad,
          y: frameLayout.screenContent.y + pad,
          w: frameLayout.screenContent.w - pad * 2,
          h: frameLayout.screenContent.h - pad * 2
        }

        // Shared panel fill behind the webcam area (instead of a hard-separated sidebar)
        if (layout.webcamStyle !== 'hidden') {
          const panelPad = Math.round(Math.max(10, frameLayout.sidebar.w * 0.05))
          const webcamPanel = {
            x: frameLayout.sidebar.x + panelPad,
            y: frameLayout.sidebar.y + panelPad,
            w: Math.max(1, frameLayout.sidebar.w - panelPad * 2),
            h: Math.max(1, frameLayout.sidebar.h - panelPad * 2)
          }
          const panelRadius = Math.round(Math.max(12, webcamPanel.w * 0.08))
          const sidebarGradient = ctx.createLinearGradient(
            webcamPanel.x,
            webcamPanel.y,
            webcamPanel.x,
            webcamPanel.y + webcamPanel.h
          )
          sidebarGradient.addColorStop(0, palette.webcamPanelStart)
          sidebarGradient.addColorStop(1, palette.webcamPanelEnd)
          ctx.save()
          ctx.fillStyle = sidebarGradient
          roundRectPath(ctx, webcamPanel.x, webcamPanel.y, webcamPanel.w, webcamPanel.h, panelRadius)
          ctx.fill()
          ctx.strokeStyle = palette.webcamPanelBorder
          ctx.lineWidth = 1
          ctx.stroke()
          ctx.restore()
        }

        // Subtle shadow behind screen content
        ctx.save()
        ctx.shadowColor = palette.screenShadow
        ctx.shadowBlur = pad * 2
        ctx.shadowOffsetY = pad * 0.5
        ctx.fillStyle = '#000'
        roundRectPath(ctx, sc.x, sc.y, sc.w, sc.h, screenRadius)
        ctx.fill()
        ctx.restore()

        // Draw screen with rounded corners
        ctx.save()
        roundRectPath(ctx, sc.x, sc.y, sc.w, sc.h, screenRadius)
        ctx.clip()
        ctx.drawImage(screenVideo, sc.x, sc.y, sc.w, sc.h)
        ctx.restore()

        // Subtle border on screen content
        ctx.save()
        ctx.strokeStyle = palette.screenBorder
        ctx.lineWidth = 1
        roundRectPath(ctx, sc.x, sc.y, sc.w, sc.h, screenRadius)
        ctx.stroke()
        ctx.restore()

        // Sidebar divider line with subtle gradient
        ctx.save()
        const dividerGrad = ctx.createLinearGradient(
          frameLayout.sidebar.x, 0,
          frameLayout.sidebar.x, frameLayout.sidebar.h
        )
        dividerGrad.addColorStop(0, 'rgba(255, 255, 255, 0)')
        dividerGrad.addColorStop(0.2, palette.divider)
        dividerGrad.addColorStop(0.8, palette.divider)
        dividerGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')
        ctx.fillStyle = dividerGrad
        ctx.fillRect(frameLayout.sidebar.x, frameLayout.sidebar.y, 1, frameLayout.sidebar.h)
        ctx.restore()

        if (
          webcamVideo &&
          webcamVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
          layout.webcamStyle !== 'hidden'
        ) {
          drawWebcamInSidebar(
            ctx,
            webcamVideo,
            frameLayout.webcamRect,
            layout.webcamStyle,
            frameLayout.canvas.w,
            layout.webcamBorderWidth,
            layout.webcamBorderColor
          )
        }

        const annotationState = useAnnotationStore.getState()
        drawAnnotations(ctx, frameLayout.canvas.w, frameLayout.canvas.h, [
          ...annotationState.elements,
          ...(annotationState.draftElement ? [annotationState.draftElement] : [])
        ], sc)
      }

      draw()
      const intervalMs = Math.max(16, Math.round(1000 / fps))
      timerRef.current = setInterval(draw, intervalMs)
      const stream = canvas.captureStream(fps)
      outputStreamRef.current = stream
      return stream
    },
    [fps, stop]
  )

  return { start, stop }
}

function drawAnnotations(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  elements: AnnotationElement[],
  targetRect?: { x: number; y: number; w: number; h: number }
) {
  const rect = targetRect ?? { x: 0, y: 0, w: canvasW, h: canvasH }
  for (const element of elements) {
    if (element.type === 'pen') {
      if (element.points.length < 2) continue
      ctx.save()
      ctx.beginPath()
      const first = denormalizePoint(element.points[0], rect)
      ctx.moveTo(first.x, first.y)
      for (let i = 1; i < element.points.length; i++) {
        const p = denormalizePoint(element.points[i], rect)
        ctx.lineTo(p.x, p.y)
      }
      ctx.strokeStyle = element.style.color
      ctx.lineWidth = Math.max(1.5, element.style.width * rect.w)
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.restore()
      continue
    }

    if (element.type === 'arrow') {
      const start = denormalizePoint(element.start, rect)
      const end = denormalizePoint(element.end, rect)
      const width = Math.max(1.5, element.style.width * rect.w)
      const headSize = Math.max(10, width * 3)
      const angle = Math.atan2(end.y - start.y, end.x - start.x)

      ctx.save()
      ctx.strokeStyle = element.style.color
      ctx.lineWidth = width
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(start.x, start.y)
      ctx.lineTo(end.x, end.y)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(end.x, end.y)
      ctx.lineTo(
        end.x - headSize * Math.cos(angle - Math.PI / 6),
        end.y - headSize * Math.sin(angle - Math.PI / 6)
      )
      ctx.moveTo(end.x, end.y)
      ctx.lineTo(
        end.x - headSize * Math.cos(angle + Math.PI / 6),
        end.y - headSize * Math.sin(angle + Math.PI / 6)
      )
      ctx.stroke()
      ctx.restore()
      continue
    }

    const a = denormalizePoint(element.start, rect)
    const b = denormalizePoint(element.end, rect)
    ctx.save()
    ctx.strokeStyle = element.style.color
    ctx.lineWidth = Math.max(1.5, element.style.width * rect.w)
    ctx.strokeRect(
      Math.min(a.x, b.x),
      Math.min(a.y, b.y),
      Math.abs(a.x - b.x),
      Math.abs(a.y - b.y)
    )
    ctx.restore()
  }
}

function denormalizePoint(
  point: AnnotationPoint,
  rect: { x: number; y: number; w: number; h: number }
) {
  return {
    x: rect.x + point.x * rect.w,
    y: rect.y + point.y * rect.h
  }
}

function computeFrameLayout(
  sourceW: number,
  sourceH: number,
  paneWidthPx: number,
  style: WebcamStyle,
  webcamHeightScale = 1
) {
  const viewportW = typeof window !== 'undefined' ? window.innerWidth || 1280 : 1280
  const outerPad = Math.round(Math.max(24, Math.min(OUTPUT_CANVAS_W, OUTPUT_CANVAS_H) * 0.035))
  const dividerW = 1
  const leftPanePx = Math.max(320, viewportW - paneWidthPx - dividerW)
  const sidebarToScreenRatio = Math.min(Math.max(paneWidthPx / leftPanePx, 0.12), 0.8)
  const sidebarW =
    style === 'hidden'
      ? Math.max(72, Math.round(sourceW * 0.06))
      : Math.max(120, Math.round(sourceW * sidebarToScreenRatio))

  const baseLayoutW = sourceW + dividerW + sidebarW
  const baseLayoutH = sourceH
  const availableW = OUTPUT_CANVAS_W - outerPad * 2
  const availableH = OUTPUT_CANVAS_H - outerPad * 2
  const scale = Math.min(availableW / baseLayoutW, availableH / baseLayoutH)

  const contentW = Math.max(1, Math.round(baseLayoutW * scale))
  const contentH = Math.max(1, Math.round(baseLayoutH * scale))
  const offsetX = Math.round((OUTPUT_CANVAS_W - contentW) / 2)
  const offsetY = Math.round((OUTPUT_CANVAS_H - contentH) / 2)

  const screenPaneW = Math.max(1, Math.round(sourceW * scale))
  const scaledDividerW = Math.max(1, Math.round(dividerW * scale))
  const sidebarScaledW = Math.max(1, contentW - screenPaneW - scaledDividerW)

  const canvas = { w: OUTPUT_CANVAS_W, h: OUTPUT_CANVAS_H }
  const screenPane = { x: offsetX, y: offsetY, w: screenPaneW, h: contentH }
  const sidebar = { x: offsetX + screenPaneW + scaledDividerW, y: offsetY, w: sidebarScaledW, h: contentH }
  const screenContent = { ...screenPane }

  const padding = Math.round(Math.max(4, sidebar.w * 0.025))
  const webcamW = Math.max(120, sidebar.w - padding * 2)
  const clampedHeightScale = Math.max(0.6, Math.min(1.2, webcamHeightScale || 1))
  const webcamH =
    style === 'circle' ? webcamW : Math.round(((webcamW * 16) / 9) * clampedHeightScale)
  const webcamRect = {
    x: Math.round(sidebar.x + (sidebar.w - webcamW) / 2),
    y: Math.round(sidebar.y + (sidebar.h - webcamH) / 2),
    w: webcamW,
    h: webcamH,
    borderRadius: style === 'circle' ? Math.round(webcamW / 2) : style === 'phone' ? 28 : 8
  }

  return { canvas, screenPane, screenContent, sidebar, webcamRect }
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2))
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function drawWebcamInSidebar(
  ctx: CanvasRenderingContext2D,
  webcamVideo: HTMLVideoElement,
  rect: { x: number; y: number; w: number; h: number; borderRadius: number },
  style: WebcamStyle,
  canvasW: number,
  borderWidth: number,
  borderColor: string
) {
  const { x, y, w, h, borderRadius } = rect
  const stroke = Math.max(1, Math.round((borderWidth || 1) * (canvasW / 1280)))

  // Shadow/glow behind webcam for depth
  ctx.save()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
  ctx.shadowBlur = Math.max(8, w * 0.06)
  ctx.shadowOffsetY = Math.max(2, w * 0.02)
  ctx.fillStyle = '#000'
  roundRectPath(ctx, x, y, w, h, borderRadius)
  ctx.fill()
  ctx.restore()

  ctx.save()
  roundRectPath(ctx, x, y, w, h, borderRadius)
  ctx.clip()
  drawMirroredCover(ctx, webcamVideo, x, y, w, h)
  ctx.restore()

  ctx.save()
  ctx.lineWidth = stroke
  ctx.strokeStyle = borderColor || '#ffffff'
  roundRectPath(ctx, x, y, w, h, borderRadius)
  ctx.stroke()
  ctx.restore()

}

function getCompositorPalette(theme: VideoFrameTheme, gradientStart?: string, gradientEnd?: string) {
  const hasCustomGradient = isHexColor(gradientStart) && isHexColor(gradientEnd)
  if (theme === 'light') {
    return {
      backdropStart: hasCustomGradient ? gradientStart! : '#f8fbff',
      backdropEnd: hasCustomGradient ? gradientEnd! : '#edf2fb',
      shellFill: '#ffffff',
      shellShadow: 'rgba(34, 52, 84, 0.12)',
      shellStroke: 'rgba(15, 23, 42, 0.06)',
      webcamPanelStart: 'rgba(247, 249, 253, 0.92)',
      webcamPanelEnd: 'rgba(241, 245, 251, 0.9)',
      webcamPanelBorder: 'rgba(15, 23, 42, 0.08)',
      divider: 'rgba(31, 41, 55, 0.12)',
      screenShadow: 'rgba(15, 23, 42, 0.18)',
      screenBorder: 'rgba(15, 23, 42, 0.08)'
    }
  }

  return {
    backdropStart: hasCustomGradient ? gradientStart! : '#0f1219',
    backdropEnd: hasCustomGradient ? gradientEnd! : '#090b10',
    shellFill: '#11151d',
    shellShadow: 'rgba(0, 0, 0, 0.45)',
    shellStroke: 'rgba(255, 255, 255, 0.05)',
    webcamPanelStart: 'rgba(20, 25, 35, 0.9)',
    webcamPanelEnd: 'rgba(18, 23, 34, 0.88)',
    webcamPanelBorder: 'rgba(255, 255, 255, 0.05)',
    divider: 'rgba(255, 255, 255, 0.08)',
    screenShadow: 'rgba(0, 0, 0, 0.42)',
    screenBorder: 'rgba(255, 255, 255, 0.07)'
  }
}

function isHexColor(value?: string): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}

function drawMirroredCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const srcW = video.videoWidth || w
  const srcH = video.videoHeight || h
  const srcAspect = srcW / srcH
  const dstAspect = w / h

  let sx = 0
  let sy = 0
  let sw = srcW
  let sh = srcH

  if (srcAspect > dstAspect) {
    sw = srcH * dstAspect
    sx = (srcW - sw) / 2
  } else {
    sh = srcW / dstAspect
    sy = (srcH - sh) / 2
  }

  ctx.save()
  ctx.translate(x + w, y)
  ctx.scale(-1, 1)
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, w, h)
  ctx.restore()
}
