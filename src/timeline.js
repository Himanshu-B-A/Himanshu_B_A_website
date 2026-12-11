// Pure functions that map the film position `t` to "what is in focus".
// Shared by the 3D scenes and the HTML stages, with no three.js import so the DOM bundle stays light.
import { journey, products, projects, testimonials } from './data'
import { EXIT_AT } from './store'

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const smooth = (a, b, x) => {
  const k = clamp((x - a) / (b - a), 0, 1)
  return k * k * (3 - 2 * k)
}

// Journey: chapter 2. It opens on a wide shot of the whole commit graph, then holds on each commit.
const J_PRE = 0.08
const J_SPAN = EXIT_AT - J_PRE
export const journeyFocus = (t) => ((t - 2 - J_PRE) / J_SPAN) * journey.length - 0.5
export const journeyIndex = (t) => clamp(Math.round(journeyFocus(t)), 0, journey.length - 1)
export const journeyT = (k) => 2 + J_PRE + (J_SPAN * (k + 0.5)) / journey.length
/** Half-length of the camera's hold on each commit, in t. */
export const JOURNEY_HOLD = (J_SPAN / journey.length) * 0.24

/** Short, stable "commit hash" for a milestone (shown in the 3D graph and in the log window). */
export function commitHash(item) {
  const s = `${item.year}${item.title}`
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7)
}

// Live products: chapter 4. -1 = the wide intro shot
export const liveIndex = (t) => {
  const l = t - 4
  if (l < 0.2) return -1
  return Math.min(products.length - 1, Math.floor((l - 0.2) / 0.22))
}
export const liveT = (k) => 4 + 0.2 + 0.22 * k + 0.11

// Project archive: chapter 5
const A_START = 0.12
const A_END = EXIT_AT - 0.04
const N = projects.length
export function archiveFocus(t) {
  const l = clamp((t - 5 - A_START) / (A_END - A_START), 0, 1) * (N - 1)
  const i = Math.floor(l)
  const s = smooth(0.3, 0.7, l - i)
  return Math.min(N - 1, i + s)
}
export const archiveIndex = (t) => clamp(Math.round(archiveFocus(t)), 0, N - 1)
export const archiveT = (i) => 5 + A_START + (i / (N - 1)) * (A_END - A_START)

// Voices: chapter 6
export const voiceIndex = (t) => clamp(Math.floor(((t - 6) / EXIT_AT) * testimonials.length), 0, testimonials.length - 1)
export const voiceT = (i) => 6 + ((i + 0.5) / testimonials.length) * EXIT_AT
