import { useSyncExternalStore } from 'react'
import { motionValue } from 'framer-motion'
import { chapters } from './data'

// Length of each chapter, in viewport heights of scrolling. Longer = slower scene.
export const CHAPTER_LENGTHS = {
  home: 1.6,
  about: 1.8,
  journey: 5.2,
  skills: 1.9,
  live: 4.2,
  projects: 4.8,
  voices: 2.6,
  contact: 1.4,
}

// Fraction of each chapter where the camera starts flying to the next scene.
export const EXIT_AT = 0.82

/** Mutable per-frame state, read inside useFrame without re-rendering React. */
export const state = {
  y: 0,
  vh: typeof window !== 'undefined' ? window.innerHeight : 800,
  vw: typeof window !== 'undefined' ? window.innerWidth : 1200,
  velocity: 0, // smoothed scroll velocity, px / frame-ish
  t: 0, // continuous chapter coordinate: chapter index + local progress
  pointer: { x: 0, y: 0 },
  starts: [], // scroll offset (px) where each chapter starts
  total: 0,
  lenis: null,
  reducedMotion:
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  // interaction from DOM -> 3D
  skillGroup: null,
}

/** Continuous chapter coordinate as a motion value, for DOM animations. */
export const tMV = motionValue(0)

export function layoutChapters(vh) {
  let acc = 0
  state.starts = chapters.map((c) => {
    const s = acc
    acc += CHAPTER_LENGTHS[c.id] * vh
    return s
  })
  state.total = acc
  return acc
}

export function yToT(y) {
  const { starts, vh } = state
  for (let i = chapters.length - 1; i >= 0; i--) {
    if (y >= starts[i]) {
      const len = CHAPTER_LENGTHS[chapters[i].id] * vh
      return i + Math.min(1, (y - starts[i]) / len)
    }
  }
  return 0
}

export function tToY(t) {
  const i = Math.max(0, Math.min(chapters.length - 1, Math.floor(t)))
  const len = CHAPTER_LENGTHS[chapters[i].id] * state.vh
  return state.starts[i] + (t - i) * len
}

export function scrollToT(t, immediate = false) {
  const y = tToY(t)
  if (state.lenis) state.lenis.scrollTo(y, { immediate, duration: immediate ? 0 : 2.2 })
  else window.scrollTo({ top: y, behavior: immediate ? 'auto' : 'smooth' })
}

export const scrollToChapter = (index) => scrollToT(index + (index === 0 ? 0 : 0.12))

/* ---------- tiny UI store for things React should re-render on ---------- */
let ui = {
  chapter: 0,
  loaded: false,
  entered: false,
  cursor: null, // label shown in the custom cursor
  modal: null, // project index
  menu: false,
}
const listeners = new Set()
const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export function setUI(patch) {
  const next = { ...ui, ...patch }
  for (const k in patch) {
    if (next[k] !== ui[k]) {
      ui = next
      listeners.forEach((l) => l())
      return
    }
  }
}
export const getUI = () => ui
export function useUI(selector) {
  return useSyncExternalStore(subscribe, () => selector(ui))
}

export const isTouch = typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches
