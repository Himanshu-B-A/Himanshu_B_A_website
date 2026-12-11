import * as THREE from 'three'
import { EXIT_AT } from '../store'
import { JOURNEY_HOLD, journeyT } from '../timeline'
import {
  BLACKHOLE,
  CAROUSEL_FRONT,
  JOURNEY_NODES,
  LIVE_CENTER,
  MIND,
  PLANET,
  SCREENS,
  SKILLS,
} from './layout'

const v = (a) => new THREE.Vector3(...a)

/**
 * Frame an object from `dist` away along `dir`, then shift the aim so the object
 * sits on one side of the screen (side=1 right, -1 left, 0 centre). In portrait the
 * object is pushed up instead, so the text panel can sit under it.
 */
function frame(obj, { dist = 9, dir = [0, 0.1, 1], side = 1, fov, aspect, portrait }) {
  const o = v(obj)
  const d = v(dir)
  if (portrait) d.x *= 0.25
  d.normalize()
  const dd = portrait ? dist * 1.55 : dist
  const pos = o.clone().addScaledVector(d, dd)
  const forward = d.clone().negate()
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize()
  const halfH = dd * Math.tan(THREE.MathUtils.degToRad(fov / 2))
  const halfW = halfH * aspect
  const look = o.clone()
  if (portrait) {
    look.y -= halfH * 0.36
  } else if (side) {
    look.addScaledVector(right, -side * Math.min(halfW * 0.46, dd * 0.42))
  }
  return { pos, look }
}

const raw = (pos, look) => ({ pos: v(pos), look: v(look) })

/** Build the list of keyed camera shots for the current viewport. */
export function buildShots(aspect, fov) {
  const portrait = aspect < 0.85
  const f = (obj, o) => frame(obj, { fov, aspect, portrait, ...o })
  const X = EXIT_AT
  const shots = []
  const add = (t, shot) => shots.push({ t, ...shot })

  // 0 · Origin — hero shot, then rise over the core and dive into the tunnel
  add(0, portrait ? raw([0, 0, 15], [0, -0.6, 0]) : raw([0, 0, 10], [0, 0, 0]))
  add(0.22, portrait ? raw([0, 0.3, 13.5], [0, -0.5, 0]) : raw([0, 0.3, 8.6], [0, 0, 0]))
  add(0.5, raw([0, 4.2, 0.6], [0, 0, -12]))
  add(0.76, raw([0, 0.3, -17], [0, 0, -34]))

  // 1 · The Mind — neural network
  add(1, f(MIND, { dist: 9.5, dir: [-0.28, 0.1, 1] }))
  add(1 + X, f(MIND, { dist: 7.8, dir: [-0.12, 0.16, 1] }))

  // 2 · The Journey — a high wide shot of the whole commit graph, then a dolly along the track,
  // holding on each commit (it sits on the right, the log window on the left)
  const J = JOURNEY_NODES
  add(2, portrait ? f([J[0][0], J[0][1], J[0][2] - 6], { dist: 14, dir: [-0.3, 0.45, 1] }) : raw([-1.4, 3.4, -50], [0.2, -0.6, -82]))
  J.forEach((node, k) => {
    const tk = journeyT(k)
    add(tk - JOURNEY_HOLD, f(node, { dist: 9.4, dir: [-0.3, 0.26, 1], side: 1 }))
    add(tk + JOURNEY_HOLD, f(node, { dist: 8.6, dir: [-0.2, 0.21, 1], side: 1 }))
  })

  // 3 · The Arsenal — skill sphere
  add(3, f(SKILLS, { dist: 13, dir: [-0.2, 0.08, 1] }))
  add(3 + X, f(SKILLS, { dist: 11.5, dir: [0.12, 0.12, 1] }))

  // 4 · Live in Production — wide shot, then each screen in turn
  add(4, portrait ? raw([0, 1.5, -163], [0, -1.2, -187]) : raw([0, 1.6, -166], [0, -2.6, -187]))
  add(4.12, portrait ? raw([0, 1.2, -165], [0, -1.0, -187]) : raw([0, 1.3, -167.5], [0, -2.4, -187]))
  SCREENS.forEach((s, k) => {
    const mid = 4 + 0.2 + 0.22 * k + 0.11
    const dir = [s.normal[0], 0.06, s.normal[2]]
    add(mid - 0.06, f(s.pos, { dist: 10.6, dir, side: 1 }))
    add(mid + 0.06, f(s.pos, { dist: 10.0, dir, side: 1 }))
  })

  // 5 · The Archive — project carousel
  add(5, f(CAROUSEL_FRONT, { dist: 12, dir: [0, 0.22, 1] }))
  add(5.12, f(CAROUSEL_FRONT, { dist: 7.8, dir: [0, 0.12, 1] }))
  add(5 + X, f(CAROUSEL_FRONT, { dist: 7.4, dir: [0.05, 0.1, 1] }))

  // 6 · Voices — over the planet's horizon
  add(6, portrait ? raw([0, 2, -276], [0, -0.6, -302]) : raw([0, 1.2, -281], [0, 1.1, -300]))
  add(6 + X, portrait ? raw([-2, 1.4, -282], [0, -0.4, -302]) : raw([-2.6, 0.7, -285], [0.6, 1.2, -302]))

  // 7 · The Next Scene — black hole finale
  add(7, f(BLACKHOLE, { dist: 22, dir: [0, 0.12, 1] }))
  add(7.6, f(BLACKHOLE, { dist: 16, dir: [0.05, 0.14, 1] }))
  add(8, f(BLACKHOLE, { dist: 14, dir: [0.08, 0.16, 1] }))

  return shots
}

/** Turn shots into two splines plus a t -> spline-parameter mapping. */
export function buildPath(aspect, fov) {
  const shots = buildShots(aspect, fov)
  const posCurve = new THREE.CatmullRomCurve3(
    shots.map((s) => s.pos),
    false,
    'centripetal',
  )
  const lookCurve = new THREE.CatmullRomCurve3(
    shots.map((s) => s.look),
    false,
    'centripetal',
  )
  const keys = shots.map((s) => s.t)
  const last = keys.length - 1
  const param = (t) => {
    if (t <= keys[0]) return 0
    if (t >= keys[last]) return 1
    let i = 0
    while (i < last && keys[i + 1] < t) i++
    const u = (t - keys[i]) / (keys[i + 1] - keys[i])
    // ease inside each segment so holds feel like a camera operator, not a slider
    const e = u * u * (3 - 2 * u)
    const mix = 0.55 * e + 0.45 * u
    return (i + mix) / last
  }
  return { posCurve, lookCurve, param }
}

// Planet position is exported for other modules that want to aim at it.
export { PLANET }
