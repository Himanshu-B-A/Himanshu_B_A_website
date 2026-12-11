// World-space layout of every scene. The camera flies down the -Z axis through them.
import { journey, products, projects } from '../data'

export const CORE = [0, 0, 0]
export const TUNNEL = { start: -7, end: -36, count: 28, radius: 4.2 }
export const MIND = [3.4, 0, -48]

// commits sit on one track to the right of the text, so the camera can dolly straight along it
const J_STEP = 60 / Math.max(1, journey.length - 1)
export const journeyNode = (k) => [2.6 + Math.sin(k * 0.9) * 0.3, Math.sin(k * 1.3) * 0.45, -64 - k * J_STEP]
export const JOURNEY_NODES = journey.map((_, k) => journeyNode(k))

export const SKILLS = [2.8, 0, -152]
export const SKILL_RADIUS = 3.0

export const SCREEN = { w: 5.2, h: 2.68 } // matches the ~1.94:1 dashboard screenshots
export const SCREENS = products.map((_, k) => {
  const rotY = [0.42, 0, -0.42][k] ?? 0
  return {
    pos: [[-6, 0, -186], [0, 0, -189], [6, 0, -186]][k],
    rotY,
    normal: [Math.sin(rotY), 0, Math.cos(rotY)],
  }
})
export const LIVE_CENTER = [0, 0, -187]

export const CAROUSEL = { center: [0, 0, -242], radius: 6.4, count: projects.length }
export const CAROUSEL_FRONT = [0, 0, -242 + 6.4]

export const PLANET = { pos: [0, -16.5, -302], radius: 14 }
export const BLACKHOLE = [0, 0.4, -368]
