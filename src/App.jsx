import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import Lenis from 'lenis'
import { chapters } from './data'
import { EXIT_AT, getUI, layoutChapters, setUI, state, tMV, tToY, useUI, yToT, isTouch } from './store'
import Preloader from './components/Preloader'
import Hud from './components/Hud'
import Cursor from './components/Cursor'
import Interactions from './components/Interactions'
import ProjectModal from './components/ProjectModal'
import Stages from './components/Stages'

const Experience = lazy(() => import('./three/Experience'))

/** How much of a "between scenes" moment we are in, 0..1 — drives the letterbox bars. */
function transition(t) {
  const i = Math.floor(t)
  const f = t - i
  const exit = i === 0 ? 0.3 : EXIT_AT
  const out = i < chapters.length - 1 ? smooth(exit - 0.03, exit + 0.08, f) : 0
  const inn = i > 0 ? 1 - smooth(0.0, 0.08, f) : 0
  return Math.max(out, inn)
}
const smooth = (a, b, x) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

function useScrollEngine(spacer) {
  useLayoutEffect(() => {
    const root = document.documentElement
    const measure = (force) => {
      const vh = window.innerHeight
      const vw = window.innerWidth
      // ignore the mobile URL bar showing/hiding, it would make the whole film jump
      if (force || vw !== state.vw || Math.abs(vh - state.vh) > 140) {
        state.vh = vh
        state.vw = vw
      }
      const total = layoutChapters(state.vh)
      spacer.current.style.height = `${total + state.vh}px`
    }
    measure(true)

    const lenis = new Lenis({
      lerp: state.reducedMotion ? 1 : 0.1,
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.5,
    })
    state.lenis = lenis
    lenis.stop()
    window.scrollTo(0, 0)

    const onScroll = () => {
      state.y = lenis.scroll
      const t = yToT(lenis.scroll)
      state.t = t
      tMV.set(t)
      setUI({ chapter: Math.min(chapters.length - 1, Math.floor(t)) })
    }
    lenis.on('scroll', onScroll)
    onScroll()
    if (import.meta.env.DEV) window.__film = { state, tToY, lenis }

    let raf
    let lastBars = ''
    const loop = (time) => {
      lenis.raf(time)
      state.velocity = lenis.velocity
      // the 3D scene only re-checks hover when the mouse moves, so drop a stale cursor label on scroll
      if (Math.abs(state.velocity) > 3 && getUI().cursor) setUI({ cursor: null })
      const bars = Math.min(1, transition(state.t) + Math.min(0.6, Math.abs(state.velocity) / 120))
      const b = bars.toFixed(3)
      if (b !== lastBars) {
        lastBars = b
        for (const el of document.getElementsByClassName('letterbox')) el.style.setProperty('--bars', b)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    const onResize = () => {
      const t = state.t
      measure(false)
      lenis.resize()
      // keep the viewer on the same frame of the film after a resize
      lenis.scrollTo(tToY(t), { immediate: true, force: true })
    }
    const onPointer = (e) => {
      if (isTouch) return
      state.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      state.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onPointer)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      lenis.destroy()
      state.lenis = null
    }
  }, [spacer])
}


export default function App() {
  const spacer = useRef()
  useScrollEngine(spacer)
  const entered = useUI((s) => s.entered)
  const modal = useUI((s) => s.modal)

  useEffect(() => {
    if (!state.lenis) return
    if (entered && modal == null) state.lenis.start()
    else state.lenis.stop()
  }, [entered, modal])

  // keyboard: jump between chapters with PageUp / PageDown feel
  useEffect(() => {
    const onKey = (e) => {
      if (getUI().modal != null) return
      if (e.key === 'Escape') setUI({ menu: false })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <Suspense fallback={null}>
        <Experience />
      </Suspense>
      <div className="grain" aria-hidden="true" />
      <Stages />
      <Hud />
      <ProjectModal />
      <Cursor />
      <Interactions />
      <Preloader />
      <div ref={spacer} className="spacer" aria-hidden="true" />
    </>
  )
}
