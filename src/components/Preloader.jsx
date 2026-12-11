import { useEffect, useState } from 'react'
import { useProgress } from '@react-three/drei'
import { setUI, useUI } from '../store'

const MIN_MS = 2600

/** Terminal boot log while textures, fonts and shaders load. */
export default function Preloader() {
  const { progress, active } = useProgress()
  const loaded = useUI((s) => s.loaded)
  const entered = useUI((s) => s.entered)
  const [start] = useState(() => performance.now())
  const [shown, setShown] = useState(0)
  const [gone, setGone] = useState(false)

  // ease the displayed number so it never jumps backwards
  useEffect(() => {
    let raf
    const tick = () => {
      setShown((s) => {
        const target = Math.max(progress, Math.min(90, ((performance.now() - start) / MIN_MS) * 90))
        return s + (Math.max(s, target) - s) * 0.08
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [progress, start])

  useEffect(() => {
    if (loaded) return
    const done = !active && progress >= 100
    const wait = Math.max(0, MIN_MS - (performance.now() - start))
    // never hold the audience hostage: go after 9s even if something is slow
    const fallback = setTimeout(() => setUI({ loaded: true }), 9000)
    let t
    if (done) t = setTimeout(() => setUI({ loaded: true }), wait)
    return () => {
      clearTimeout(t)
      clearTimeout(fallback)
    }
  }, [active, progress, loaded, start])

  useEffect(() => {
    if (!loaded) return
    const a = setTimeout(() => {
      setUI({ entered: true })
      document.documentElement.classList.add('is-entered')
    }, 900)
    const b = setTimeout(() => setGone(true), 2000)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [loaded])

  if (gone) return null
  const pct = loaded ? 100 : Math.min(99, Math.round(shown))
  // boot log: each line lands once loading passes its threshold
  const log = [
    [0, <><span className="tk-dim">{'// a himanshu b a production'}</span></>],
    [0, <><span className="tk-fn">$</span> npm run film</>],
    [6, <span className="tk-dim">{'> himanshu-portfolio@2.0.0 film'}</span>],
    [14, <span className="tk-dim">{'> vite --mode cinema'}</span>],
    [30, <><span className="tk-str">ok</span> shaders compiled</>],
    [52, <><span className="tk-str">ok</span> 3 live products mounted</>],
    [76, <><span className="tk-str">ok</span> 8 scenes linked</>],
  ]
  return (
    <div className={`loader ${loaded ? 'is-done' : ''} ${entered ? 'is-entered' : ''}`} role="status" aria-label={`Loading ${pct}%`}>
      <div className="loader__half loader__half--top" />
      <div className="loader__half loader__half--bottom" />
      <div className="loader__content">
        <div className="boot">
          <div className="boot__bar">
            <i />
            <i />
            <i />
            <span className="mono">zsh · himanshu@portfolio</span>
          </div>
          <div className="boot__body mono">
            {log.map(([at, line], i) => (pct >= at ? <p key={i}>{line}</p> : null))}
            <p className="boot__progress">
              <span className="boot__track">
                <i style={{ width: `${pct}%` }} />
              </span>
              <span className="tk-var">{String(pct).padStart(3, '0')}%</span>
            </p>
            {loaded ? (
              <p>
                <span className="tk-kw">ready</span> rolling camera<span className="caret" />
              </p>
            ) : (
              <p>
                <span className="caret" />
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
