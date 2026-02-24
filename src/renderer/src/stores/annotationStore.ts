import { create } from 'zustand'

export type AnnotationTool = 'pen' | 'arrow' | 'rect'

export interface AnnotationPoint {
  x: number // normalized 0..1
  y: number // normalized 0..1
}

export interface AnnotationStyle {
  color: string
  width: number // normalized width relative to canvas width
}

export interface PenAnnotation {
  id: string
  type: 'pen'
  points: AnnotationPoint[]
  style: AnnotationStyle
}

export interface ArrowAnnotation {
  id: string
  type: 'arrow'
  start: AnnotationPoint
  end: AnnotationPoint
  style: AnnotationStyle
}

export interface RectAnnotation {
  id: string
  type: 'rect'
  start: AnnotationPoint
  end: AnnotationPoint
  style: AnnotationStyle
}

export type AnnotationElement = PenAnnotation | ArrowAnnotation | RectAnnotation

interface AnnotationState {
  tool: AnnotationTool
  color: string
  strokeWidth: number // normalized width (e.g. 0.004)
  elements: AnnotationElement[]
  draftElement: AnnotationElement | null

  setTool: (tool: AnnotationTool) => void
  setColor: (color: string) => void
  setStrokeWidth: (width: number) => void
  setDraftElement: (element: AnnotationElement | null) => void
  commitDraft: () => void
  clearDraft: () => void
  addElement: (element: AnnotationElement) => void
  undo: () => void
  clearAll: () => void
}

export const useAnnotationStore = create<AnnotationState>((set) => ({
  tool: 'pen',
  color: '#2563eb',
  strokeWidth: 0.004,
  elements: [],
  draftElement: null,

  setTool: (tool) => set({ tool }),
  setColor: (color) => set({ color }),
  setStrokeWidth: (strokeWidth) => set({ strokeWidth }),
  setDraftElement: (draftElement) => set({ draftElement }),
  commitDraft: () =>
    set((state) =>
      state.draftElement
        ? { elements: [...state.elements, state.draftElement], draftElement: null }
        : state
    ),
  clearDraft: () => set({ draftElement: null }),
  addElement: (element) => set((state) => ({ elements: [...state.elements, element] })),
  undo: () => set((state) => ({ elements: state.elements.slice(0, -1) })),
  clearAll: () => set({ elements: [], draftElement: null })
}))

export function createAnnotationId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}
