import { useEffect, useRef, useState } from 'react'
import { isTouch, useUI } from '../store'

/** Dot + lagging ring. Grows over links/buttons and shows labels for 3D objects. */
export default function Cursor() {
  const dot = useRef()
  const ring = useRef()
  const label = useUI((s) => s.cursor)
  const [overLink, setOverLink] = useState(false)
  const [down, setDown] = useState(false)

  useEffect(() => {
    if (isTouch) return
    const pos = { x: innerWidth / 2, y: innerHeight / 2 }
    const lag = { ...pos }
    let raf
    const move = (e) => {
      pos.x = e.clientX
      pos.y = e.clientY
      const el = e.target.closest?.('a, button, [role="button"], .group, input, textarea')
      setOverLink(!!el)
    }
    const loop = () => {
      lag.x += (pos.x - lag.x) * 0.16
      lag.y += (pos.y - lag.y) * 0.16
      if (dot.current) dot.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`
      if (ring.current) ring.current.style.transform = `translate3d(${lag.x}px, ${lag.y}px, 0)`
      raf = requestAnimationFrame(loop)
    }
    const dn = () => setDown(true)
    const up = () => setDown(false)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerdown', dn)
    window.addEventListener('pointerup', up)
    raf = requestAnimationFrame(loop)
    document.documentElement.classList.add('has-cursor')
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', dn)
      window.removeEventListener('pointerup', up)
      document.documentElement.classList.remove('has-cursor')
    }
  }, [])

  if (isTouch) return null
  const mode = label ? 'is-label' : overLink ? 'is-link' : ''
  return (
    <>
      <div ref={ring} className={`cursor-ring ${mode} ${down ? 'is-down' : ''}`} aria-hidden="true">
        <span>{label}</span>
      </div>
      <div ref={dot} className="cursor-dot" aria-hidden="true" />
    </>
  )
}
