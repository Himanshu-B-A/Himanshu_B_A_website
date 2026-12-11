import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { chapters, profile } from '../data'
import { scrollToChapter, setUI, state, useUI } from '../store'
import { Icon } from './Icons'

/** File extension and icon colour for each chapter's tab. */
const TAB = [
  ['.tsx', '#4de1ff'],
  ['.md', '#82aaff'],
  ['.log', '#ffb547'],
  ['.ts', '#3b82f6'],
  ['.tsx', '#22d3a6'],
  ['/', '#c792ea'],
  ['.md', '#ff7ab8'],
  ['.sh', '#9ee57a'],
]

const FPS = 24
const RUNTIME = 8 * 42 // seconds of "film" for the whole scroll

function Timecode() {
  const ref = useRef()
  const bar = useRef()
  useEffect(() => {
    let raf
    const tick = () => {
      const t = state.t
      const secs = (t / chapters.length) * RUNTIME
      const m = Math.floor(secs / 60)
      const s = Math.floor(secs % 60)
      const f = Math.floor((secs % 1) * FPS)
      if (ref.current)
        ref.current.textContent = `00:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`
      if (bar.current) bar.current.style.transform = `scaleX(${(t / chapters.length).toFixed(4)})`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <>
      <span ref={ref} className="timecode">00:00:00:00</span>
      <span className="progress" aria-hidden="true">
        <span ref={bar} className="progress__bar" />
      </span>
    </>
  )
}

export default function Hud() {
  const chapter = useUI((s) => s.chapter)
  const menu = useUI((s) => s.menu)
  const entered = useUI((s) => s.entered)
  const go = (i) => {
    setUI({ menu: false })
    scrollToChapter(i)
  }

  return (
    <div className={`hud ${entered ? 'is-on' : ''} ${chapter === chapters.length - 1 ? 'is-end' : ''}`}>
      <div className="letterbox letterbox--top" aria-hidden="true" />
      {/* a scan line sweeps the frame on every chapter cut */}
      {entered && <div key={chapter} className="cut" aria-hidden="true" />}
      <div className="letterbox letterbox--bottom" aria-hidden="true" />

      <header className="nav">
        <button className="brand" onClick={() => go(0)} aria-label="Back to start">
          <span className="brand__mark">
            <span>{'</>'}</span>
          </span>
          <span className="brand__name">
            {profile.name}
            <small className="mono">~/engineer/builder</small>
          </span>
        </button>
        <nav className="nav__links" aria-label="Chapters">
          {chapters.map((c, i) => (
            <button key={c.id} className={`nav__link ${chapter === i ? 'is-on' : ''}`} onClick={() => go(i)}>
              <i className="nav__icon" style={{ '--c': TAB[i][1] }} aria-hidden="true" />
              <span className="nav__name">{c.nav.toLowerCase()}</span>
              <span className="nav__ext">{TAB[i][0]}</span>
            </button>
          ))}
        </nav>
        <div className="nav__right">
          <a className="btn btn--sm btn--ghost nav__resume" href={profile.resume} target="_blank" rel="noopener noreferrer">
            <Icon name="doc" size={16} /> resume.pdf
          </a>
          <button className="nav__burger" onClick={() => setUI({ menu: !menu })} aria-label="Menu" aria-expanded={menu}>
            <Icon name={menu ? 'close' : 'menu'} size={22} />
          </button>
        </div>
      </header>

      <div className="slate mono" aria-hidden="true">
        <span className="slate__rec">
          <i /> REC
        </span>
        <span className="slate__branch">main</span>
        <span className="slate__ch">
          <span className="tk-dim">src/film/</span>
          {String(chapter).padStart(2, '0')}-{chapters[chapter].id}.tsx
        </span>
        <Timecode />
      </div>

      <nav className="strip" aria-label="Scene selector">
        {chapters.map((c, i) => (
          <button key={c.id} className={`strip__f ${chapter === i ? 'is-on' : ''}`} onClick={() => go(i)} title={c.label}>
            <span className="mono">{String(i).padStart(2, '0')}</span>
            <em>{c.label}</em>
          </button>
        ))}
      </nav>

      <AnimatePresence>
        {menu && (
          <motion.div
            className="menu"
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.55, ease: [0.76, 0, 0.24, 1] }}
          >
            <ol>
              {chapters.map((c, i) => (
                <motion.li
                  key={c.id}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.05 }}
                >
                  <button onClick={() => go(i)} className={chapter === i ? 'is-on' : ''}>
                    <span className="mono">{String(i).padStart(2, '0')}</span> {c.label}
                  </button>
                </motion.li>
              ))}
            </ol>
            <div className="menu__foot mono">
              <a href={profile.github} target="_blank" rel="noopener noreferrer">GitHub</a>
              <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
              <a href={profile.resume} target="_blank" rel="noopener noreferrer">Résumé</a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
