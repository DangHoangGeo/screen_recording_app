import { useCallback, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useCaptureStore } from '../../../stores/captureStore'
import {
  createAnnotationId,
  useAnnotationStore,
  type AnnotationElement,
  type AnnotationPoint,
} from '../../../stores/annotationStore'
import { cn } from '../../../lib/utils'

export function AnnotationLayer() {
  const rootRef = useRef<HTMLDivElement>(null)
  const pointerIdRef = useRef<number | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const { screenStream } = useCaptureStore()
  const {
    tool,
    color,
    strokeWidth,
    elements,
    draftElement,
    setDraftElement,
    commitDraft,
    clearDraft,
  } = useAnnotationStore()

  const videoAspect = useMemo(() => {
    const track = screenStream?.getVideoTracks()[0]
    const settings = track?.getSettings()
    const width = settings?.width ?? 1920
    const height = settings?.height ?? 1080
    return width > 0 && height > 0 ? width / height : 16 / 9
  }, [screenStream])

  const allElements = useMemo(
    () => (draftElement ? [...elements, draftElement] : elements),
    [draftElement, elements]
  )

  const getStageGeometry = useCallback(() => {
    const el = rootRef.current
    if (!el) return null

    const rect = el.getBoundingClientRect()
    const containerAspect = rect.width / rect.height

    let contentW = rect.width
    let contentH = rect.height
    let contentX = 0
    let contentY = 0

    if (containerAspect > videoAspect) {
      contentW = rect.height * videoAspect
      contentX = (rect.width - contentW) / 2
    } else {
      contentH = rect.width / videoAspect
      contentY = (rect.height - contentH) / 2
    }

    return { rect, contentX, contentY, contentW, contentH }
  }, [videoAspect])

  const getNormalizedPoint = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>): AnnotationPoint | null => {
      const g = getStageGeometry()
      if (!g) return null
      const x = e.clientX - g.rect.left
      const y = e.clientY - g.rect.top

      if (x < g.contentX || x > g.contentX + g.contentW || y < g.contentY || y > g.contentY + g.contentH) {
        return null
      }

      return {
        x: clamp((x - g.contentX) / g.contentW),
        y: clamp((y - g.contentY) / g.contentH)
      }
    },
    [getStageGeometry]
  )

  const updateDraft = useCallback(
    (point: AnnotationPoint) => {
      const state = useAnnotationStore.getState()
      const current = state.draftElement
      if (!current) return

      if (current.type === 'pen') {
        if (current.points.length > 0) {
          const last = current.points[current.points.length - 1]
          if (distance(last, point) < 0.002) return
        }
        state.setDraftElement({
          ...current,
          points: [...current.points, point]
        })
        return
      }

      if (current.type === 'arrow') {
        state.setDraftElement({ ...current, end: point })
        return
      }

      state.setDraftElement({ ...current, end: point })
    },
    []
  )

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!screenStream) return
      const point = getNormalizedPoint(e)
      if (!point) return

      const style = { color, width: strokeWidth }
      const id = createAnnotationId()

      let nextDraft: AnnotationElement
      if (tool === 'pen') {
        nextDraft = { id, type: 'pen', points: [point], style }
      } else if (tool === 'arrow') {
        nextDraft = { id, type: 'arrow', start: point, end: point, style }
      } else {
        nextDraft = { id, type: 'rect', start: point, end: point, style }
      }

      setIsDrawing(true)
      pointerIdRef.current = e.pointerId
      e.currentTarget.setPointerCapture(e.pointerId)
      setDraftElement(nextDraft)
    },
    [color, getNormalizedPoint, screenStream, setDraftElement, strokeWidth, tool]
  )

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!isDrawing || pointerIdRef.current !== e.pointerId) return
      const point = getNormalizedPoint(e)
      if (!point) return
      updateDraft(point)
    },
    [getNormalizedPoint, isDrawing, updateDraft]
  )

  const finishDrawing = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!isDrawing || pointerIdRef.current !== e.pointerId) return
      const point = getNormalizedPoint(e)
      if (point) updateDraft(point)

      const draft = useAnnotationStore.getState().draftElement
      if (!draft || isTooSmall(draft)) {
        clearDraft()
      } else {
        commitDraft()
      }

      setIsDrawing(false)
      pointerIdRef.current = null
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        // Ignore capture errors on fast pointer transitions.
      }
    },
    [clearDraft, commitDraft, getNormalizedPoint, isDrawing, updateDraft]
  )

  if (!screenStream) return null

  const g = getStageGeometry()

  return (
    <div ref={rootRef} className="absolute inset-0 pointer-events-none">
      <div
        className={cn(
          'absolute inset-0 pointer-events-auto',
          isDrawing ? 'cursor-crosshair' : 'cursor-crosshair'
        )}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrawing}
        onPointerCancel={finishDrawing}
      >
        {g && (
          <svg className="absolute inset-0" viewBox={`0 0 ${g.rect.width} ${g.rect.height}`} preserveAspectRatio="none">
            {allElements.map((element) => renderElementSvg(element, g))}
          </svg>
        )}
      </div>
    </div>
  )
}

function renderElementSvg(
  element: AnnotationElement,
  g: { contentX: number; contentY: number; contentW: number; contentH: number; rect: DOMRect }
) {
  if (element.type === 'pen') {
    if (element.points.length < 2) return null
    const d = element.points
      .map((p, i) => {
        const { x, y } = denormalize(p, g)
        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`
      })
      .join(' ')

    return (
      <path
        key={element.id}
        d={d}
        fill="none"
        stroke={element.style.color}
        strokeWidth={Math.max(1.5, element.style.width * g.contentW)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )
  }

  if (element.type === 'arrow') {
    const start = denormalize(element.start, g)
    const end = denormalize(element.end, g)
    const width = Math.max(1.5, element.style.width * g.contentW)
    const head = buildArrowHead(start, end, Math.max(8, width * 3))

    return (
      <g key={element.id}>
        <line
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          stroke={element.style.color}
          strokeWidth={width}
          strokeLinecap="round"
        />
        <path d={head} fill="none" stroke={element.style.color} strokeWidth={width} strokeLinecap="round" />
      </g>
    )
  }

  const a = denormalize(element.start, g)
  const b = denormalize(element.end, g)
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  const w = Math.abs(a.x - b.x)
  const h = Math.abs(a.y - b.y)

  return (
    <rect
      key={element.id}
      x={x}
      y={y}
      width={w}
      height={h}
      fill="transparent"
      stroke={element.style.color}
      strokeWidth={Math.max(1.5, element.style.width * g.contentW)}
      rx={8}
    />
  )
}

function denormalize(
  point: AnnotationPoint,
  g: { contentX: number; contentY: number; contentW: number; contentH: number }
) {
  return {
    x: g.contentX + point.x * g.contentW,
    y: g.contentY + point.y * g.contentH
  }
}

function buildArrowHead(start: { x: number; y: number }, end: { x: number; y: number }, size: number) {
  const angle = Math.atan2(end.y - start.y, end.x - start.x)
  const left = {
    x: end.x - size * Math.cos(angle - Math.PI / 6),
    y: end.y - size * Math.sin(angle - Math.PI / 6)
  }
  const right = {
    x: end.x - size * Math.cos(angle + Math.PI / 6),
    y: end.y - size * Math.sin(angle + Math.PI / 6)
  }
  return `M ${left.x} ${left.y} L ${end.x} ${end.y} L ${right.x} ${right.y}`
}

function isTooSmall(element: AnnotationElement) {
  if (element.type === 'pen') return element.points.length < 2
  if (element.type === 'arrow') return distance(element.start, element.end) < 0.01
  return distance(element.start, element.end) < 0.01
}

function distance(a: AnnotationPoint, b: AnnotationPoint) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

function clamp(v: number) {
  return Math.max(0, Math.min(1, v))
}
