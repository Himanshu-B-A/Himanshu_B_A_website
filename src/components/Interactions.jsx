import { useEffect } from 'react'
import { isTouch } from '../store'

/*
 * Pointer micro-interactions, all handled by one delegated listener:
 *  - editor windows tilt towards the pointer with a soft glare
 *  - primary and ghost buttons are pulled towards the pointer (magnetic)
 *  - nav tab names "decode" through code glyphs on hover
 * Only CSS custom properties and the individual `translate` property are written, so nothing
 * here fights the reveal transforms, and nothing runs while the pointer is still.
 */
const GLYPHS = '{}[]<>/=+*_-#01$;:'

function decode(el) {
  const node = el.firstChild
  if (!node || node.nodeType !== 3 || el.dataset.busy) return
  const text = el.dataset.text || (el.dataset.text = node.nodeValue)
  el.dataset.busy = '1'
  let frame = 0
  const total = 12
  const tick = () => {
    frame++
    const done = Math.floor((frame / total) * text.length)
    node.nodeValue = [...text].map((ch, i) => (i < done ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('')
    if (frame < total) requestAnimationFrame(tick)
    else {
      node.nodeValue = text
      delete el.dataset.busy
    }
  }
  requestAnimationFrame(tick)
}

export default function Interactions() {
  useEffect(() => {
    if (isTouch || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let win = null
    let mag = null
    let raf = 0
    let last = null

    const settle = (el) => {
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
      el.classList.remove('is-hot')
    }
    const apply = () => {
      raf = 0
      const e = last
      const t = e.target
      const w = t.closest?.('.stage.is-active .win')
      if (win && win !== w) settle(win)
      win = w
      if (w) {
        const r = w.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width
        const py = (e.clientY - r.top) / r.height
        w.classList.add('is-tilt', 'is-hot')
        w.style.setProperty('--rx', `${((0.5 - py) * 4).toFixed(2)}deg`)
        w.style.setProperty('--ry', `${((px - 0.5) * 5).toFixed(2)}deg`)
        w.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`)
        w.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`)
      }
      const b = t.closest?.('.btn--primary, .stage .btn--ghost, .socials a')
      if (mag && mag !== b) mag.style.translate = ''
      mag = b
      if (b) {
        const r = b.getBoundingClientRect()
        const dx = e.clientX - (r.left + r.width / 2)
        const dy = e.clientY - (r.top + r.height / 2)
        b.style.translate = `${(dx * 0.22).toFixed(1)}px ${(dy * 0.3).toFixed(1)}px`
      }
    }
    const move = (e) => {
      last = e
      if (!raf) raf = requestAnimationFrame(apply)
    }
    const over = (e) => {
      const n = e.target.closest?.('.nav__name')
      if (n) decode(n)
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerover', over, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerover', over)
    }
  }, [])
  return null
}
