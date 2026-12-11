import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { chapters, journey, products, profile, projects, skillGroups, stats, testimonials } from '../data'
import { EXIT_AT, isTouch, scrollToChapter, scrollToT, setUI, state, tMV, useUI } from '../store'
import {
  archiveIndex,
  archiveT,
  clamp,
  commitHash,
  journeyIndex,
  journeyT,
  liveIndex,
  liveT,
  smooth,
  voiceIndex,
  voiceT,
} from '../timeline'
import { Icon } from './Icons'

/** Re-render only when a value derived from the film position changes. */
function useDerived(fn) {
  const [v, setV] = useState(() => fn(tMV.get()))
  useEffect(() => tMV.on('change', (t) => setV(fn(t))), []) // eslint-disable-line react-hooks/exhaustive-deps
  return v
}

/** A full-screen HTML layer that fades, lifts and blurs in/out with its chapter. */
function Stage({ index, enter = 0.1, exit = EXIT_AT, className = '', children }) {
  const ref = useRef()
  const last = index === chapters.length - 1
  useEffect(() => {
    const el = ref.current
    let wasHidden = false
    const apply = (t) => {
      const a = t - index
      // far from this chapter: nothing changes, skip the style writes
      if (wasHidden && (a < -0.05 || a > 1.05)) return
      const inn = index === 0 ? 1 : smooth(-0.01, enter, a)
      const out = last ? 1 : 1 - smooth(exit - 0.04, exit + 0.06, a)
      const op = clamp(Math.min(inn, out), 0, 1)
      el.style.opacity = op.toFixed(3)
      el.style.setProperty('--p', clamp(a, 0, 1).toFixed(4))
      const y = (1 - inn) * 70 - (1 - out) * 90
      el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${(1 + (1 - out) * 0.08).toFixed(4)})`
      const visible = op > 0.02
      wasHidden = !visible
      const on = op > 0.55
      if (el.classList.contains('is-active') !== on) el.classList.toggle('is-active', on)
      if (el.dataset.visible !== String(visible)) {
        el.dataset.visible = String(visible)
        el.style.visibility = visible ? 'visible' : 'hidden'
        el.inert = !visible
      }
    }
    apply(tMV.get())
    return tMV.on('change', apply)
  }, [index, enter, exit, last])
  return (
    <section ref={ref} className={`stage ${className}`} id={chapters[index].id} aria-label={chapters[index].label}>
      {children}
    </section>
  )
}

/** Editor-window chrome: traffic lights, a file name and a right-hand meta label. */
function Win({ file, meta, className = '', style, children }) {
  return (
    <div className={`win ${className}`} style={style}>
      <div className="win__bar">
        <span className="win__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="win__file mono">{file}</span>
        {meta && <span className="win__meta mono">{meta}</span>}
      </div>
      <div className="win__body">{children}</div>
    </div>
  )
}

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const camel = (t) => {
  const w = t.split(/[^A-Za-z0-9]+/).filter(Boolean)
  return w[0].toLowerCase() + w.slice(1).map((x) => x[0].toUpperCase() + x.slice(1).toLowerCase()).join('')
}

const COMMANDS = [
  'whoami',
  'cat about.md',
  'git log --graph journey',
  'npm ls --depth=0',
  'curl -I live.products',
  'ls ~/projects',
  'cat reviews/*.md',
  './contact.sh',
]

function Kicker({ n, label, color }) {
  const active = useUI((s) => s.chapter === n)
  return (
    <p className="kicker mono" style={color ? { '--k': color } : undefined}>
      <span className="kicker__n">{String(n).padStart(2, '0')}</span>
      <span className="kicker__cmd">
        <span className="tk-dim">~/portfolio</span> <span className="tk-fn">$</span>{' '}
        <Typed text={COMMANDS[n]} run={active} delay={250} speed={42} />
      </span>
      <span className="kicker__label">{'// '}{label}</span>
    </p>
  )
}

/** Heading lines that slide up out of a mask when their chapter becomes active. */
const Lines = ({ children }) =>
  [].concat(children).map((line, i) => (
    <span key={i} className="ln">
      <span className="ln__in" style={{ '--i': i }}>
        {line}
      </span>
    </span>
  ))

/* ------------------------------ 0 · ORIGIN ------------------------------ */
function RoleTicker() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % profile.roles.length), 2400)
    return () => clearInterval(id)
  }, [])
  return (
    <span className="ticker" aria-live="polite">
      <AnimatePresence mode="wait">
        <motion.span
          key={i}
          className="ticker__word"
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-100%', opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          {profile.roles[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** Types a short string once the film has started. */
function Typed({ text, delay = 0, speed = 70, run }) {
  const entered = useUI((s) => s.entered)
  const go = run === undefined ? entered : entered && run
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!go) return setN(0)
    if (state.reducedMotion) return setN(text.length)
    let i = 0
    let id
    const t = setTimeout(() => {
      id = setInterval(() => {
        i++
        setN(i)
        if (i >= text.length) clearInterval(id)
      }, speed)
    }, delay)
    return () => {
      clearTimeout(t)
      clearInterval(id)
    }
  }, [go, text, delay, speed])
  return (
    <>
      {text.slice(0, n)}
      <span className={`caret ${n >= text.length ? 'is-idle' : ''}`} aria-hidden="true" />
    </>
  )
}

const Split = ({ text, from = 0 }) =>
  [...text].map((c, i) => (
    <span key={i} className="split" style={{ '--i': i + from }}>
      {c === ' ' ? '\u00a0' : c}
    </span>
  ))

function Origin() {
  return (
    <Stage index={0} exit={0.3} className="stage--hero">
      <div className="hero">
        <p className="hero__prompt mono reveal" style={{ '--d': '0.1s' }} aria-hidden="true">
          <span className="tk-dim">~/portfolio</span> <span className="tk-fn">$</span> <Typed text="whoami" delay={500} />
        </p>
        <h1 className="hero__name" aria-label={profile.name}>
          <Split text="Himanshu" from={4} /> <span className="hero__initials">
            <Split text="B A" from={13} />
          </span>
        </h1>
        <p className="hero__code mono reveal" style={{ '--d': '1.3s' }}>
          <span className="tk-kw">const</span> <span className="tk-var">role</span> <span className="tk-p">=</span>{' '}
          <span className="tk-str">
            &apos;
            <RoleTicker />
            &apos;<span className="tk-p">;</span>
          </span>
        </p>
        <p className="hero__tag reveal" style={{ '--d': '1.45s' }}>
          {profile.tagline}
        </p>
        <div className="hero__cta reveal" style={{ '--d': '1.6s' }}>
          <button className="btn btn--primary" onClick={() => scrollToChapter(1)}>
            <Icon name="play" /> Run the film
          </button>
          <button className="btn btn--ghost" onClick={() => scrollToChapter(4)}>
            <span className="live-dot" /> See live products
          </button>
        </div>
      </div>
      <p className="hero__side mono reveal" style={{ '--d': '1.9s' }} aria-hidden="true">
        <span className="tk-dim">{'// '}</span>
        {profile.location} · 12.97° N 77.59° E
      </p>
      <div className="hero__hint mono reveal" style={{ '--d': '2s' }}>
        <span className="hero__mouse" aria-hidden="true">
          <i />
        </span>
        <span>Scroll to roll camera</span>
      </div>
    </Stage>
  )
}

/* ------------------------------ 1 · THE MIND ------------------------------ */
function CountUp({ value, suffix, run }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (!run) return
    let raf
    const start = performance.now()
    const tick = (now) => {
      const k = Math.min(1, (now - start) / 1400)
      setV(Math.round(value * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [run, value])
  return (
    <>
      {v}
      {suffix}
    </>
  )
}

function Mind() {
  const active = useUI((s) => s.chapter === 1)
  return (
    <Stage index={1} className="stage--left">
      <div className="panel">
        <Kicker n={1} label="The Mind" />
        <h2 className="h2">
          <Lines>{['Engineer by training.', <span className="grad">Builder by instinct.</span>]}</Lines>
        </h2>
        <p className="lead rv" style={{ '--d': '0.35s' }}>
          I&apos;m an Information Science Engineering student at Dayananda Sagar College of Engineering, working across
          blockchain, AI/ML and full-stack web development. Internships at <b>ISRO</b>, <b>Bluestock Fintech</b> and{' '}
          <b>RLogic Technologies</b> taught me to ship solutions to real problems. Today I build ERP systems that
          medical colleges and labs run on every day.
        </p>
        <Win file="stats.json" meta={`${stats.length} keys`} className="rv" style={{ '--d': '0.5s' }}>
          <div className="stats">
            {stats.map((s) => (
              <div className="stat" key={s.label}>
                <div className="stat__v">
                  <CountUp value={s.value} suffix={s.suffix} run={active} />
                </div>
                <div className="stat__l">{s.label}</div>
                <div className="stat__s mono">{'// '}{s.sub}</div>
              </div>
            ))}
          </div>
        </Win>
      </div>
    </Stage>
  )
}

/* ------------------------------ 2 · THE JOURNEY ------------------------------ */
function Journey() {
  const k = useDerived(journeyIndex)
  const item = journey[k]
  const side = 'left' // the commit graph always sits on the right
  const head = k === journey.length - 1
  return (
    <Stage index={2} className="stage--journey">
      <header className="journey__head">
        <Kicker n={2} label="The Journey" />
        <h2 className="h3">
          <Lines>{[<>From a diploma desk to ISRO&apos;s satellites.</>]}</Lines>
        </h2>
      </header>
      <div className={`journey__slot journey__slot--${side}`}>
        <AnimatePresence mode="wait">
          <motion.article
            key={k}
            className="milestone"
            style={{ '--c': item.color }}
            initial={{ opacity: 0, x: side === 'left' ? -40 : 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: side === 'left' ? 40 : -40 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <Win file={`journey/${item.year}.log`} meta={item.kind === 'education' ? 'education' : 'experience'}>
              <p className="milestone__commit mono">
                <span className="g-hash">commit {commitHash(item)}</span>
                {head && (
                  <>
                    {' ('}
                    <span className="g-head">HEAD -&gt; </span>
                    <span className="g-branch">main</span>)
                  </>
                )}
              </p>
              <div className="milestone__top">
                <span className="milestone__year">{item.year}</span>
                <span className="mono milestone__when">{item.when}</span>
              </div>
              <h3 className="milestone__title">{item.title}</h3>
              <p className="milestone__org">
                {item.org} <span>· {item.place}</span>
              </p>
              <ul className="ticks">
                {item.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </Win>
          </motion.article>
        </AnimatePresence>
      </div>
      <nav className="steps" aria-label="Journey milestones">
        {journey.map((j, i) => (
          <button
            key={i}
            className={`steps__b ${i === k ? 'is-on' : ''}`}
            style={{ '--c': j.color }}
            onClick={() => scrollToT(journeyT(i))}
            aria-label={`${j.year} · ${j.title}`}
          >
            <span className="steps__dot" />
            <span className="mono">{j.year}</span>
          </button>
        ))}
      </nav>
    </Stage>
  )
}

/* ------------------------------ 3 · THE ARSENAL ------------------------------ */
function Skills() {
  const [group, setGroup] = useState(null)
  const pick = (g) => {
    state.skillGroup = g
    setGroup(g)
  }
  return (
    <Stage index={3} className="stage--left">
      <div className="panel panel--narrow">
        <Kicker n={3} label="The Arsenal" />
        <h2 className="h2">
          <Lines>{[<>Tools of the <span className="grad">trade.</span></>]}</Lines>
        </h2>
        <p className="lead rv" style={{ '--d': '0.3s' }}>
          {isTouch ? 'Drag the sphere to spin it. Tap a group to light it up.' : 'Drag the sphere to spin it. Hover a group to light it up.'}
        </p>
        <Win file="skills.ts" meta={`${skillGroups.reduce((n, g) => n + g.items.length, 0)} deps`} className="win--code rv" style={{ '--d': '0.45s' }}>
          <ol className="code mono">
            <li className="code__l">
              <span className="tk-kw">export const</span> <span className="tk-var">stack</span> <span className="tk-p">= {'{'}</span>
            </li>
            {skillGroups.map((g) => (
              <li
                key={g.name}
                className={`code__l code__l--group ${group === g.name ? 'is-on' : ''}`}
                style={{ '--c': g.color }}
                onMouseEnter={() => !isTouch && pick(g.name)}
                onMouseLeave={() => !isTouch && pick(null)}
                onClick={() => isTouch && pick(group === g.name ? null : g.name)}
              >
                <span className="code__key">{camel(g.name)}</span>
                <span className="tk-p">: [</span>
                {g.items.map((it, i) => (
                  <span key={it} className="code__str">
                    &apos;{it}&apos;{i < g.items.length - 1 && <span className="tk-p">, </span>}
                  </span>
                ))}
                <span className="tk-p">],</span>
              </li>
            ))}
            <li className="code__l">
              <span className="tk-p">{'}'}</span>
            </li>
          </ol>
        </Win>
      </div>
    </Stage>
  )
}

/* ------------------------------ 4 · LIVE IN PRODUCTION ------------------------------ */
function Live() {
  const k = useDerived(liveIndex)
  return (
    <Stage index={4} enter={0.08} className="stage--live">
      <AnimatePresence mode="wait">
        {k === -1 ? (
          <motion.div
            key="intro"
            className="live-intro"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.5 }}
          >
            <Kicker n={4} label="Live in Production" />
            <h2 className="h1 live-intro__title">
              <Lines>{[<>Three systems. <span className="grad">Running right now.</span></>]}</Lines>
            </h2>
            <p className="lead lead--center">
              ERP platforms I built that medical colleges, a dental department and a microbiology lab use every day.
            </p>
            <div className="live-intro__row">
              {products.map((p, i) => (
                <button key={p.id} className="live-chip" style={{ '--c': p.color }} onClick={() => scrollToT(liveT(i))}>
                  <span className="live-dot" style={{ background: p.color }} /> {p.name}
                </button>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.article
            key={products[k].id}
            className="panel product"
            style={{ '--c': products[k].color }}
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 50 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <Win
              file={products[k].host}
              meta={
                <>
                  <span className="live-dot" /> {String(k + 1).padStart(2, '0')}/{String(products.length).padStart(2, '0')}
                </>
              }
            >
            <p className="product__kicker mono">{products[k].kicker}</p>
            <h2 className="h2 product__name">{products[k].name}</h2>
            <p className="product__headline">{products[k].headline}</p>
            <p className="lead">{products[k].description}</p>
            <ul className="features">
              {products[k].features.map((f) => (
                <li key={f}>
                  <Icon name="check" /> {f}
                </li>
              ))}
            </ul>
            <div className="product__cta">
              <a className="btn btn--primary" href={products[k].url} target="_blank" rel="noopener noreferrer">
                Open live site <Icon name="arrow" />
              </a>
              <span className="mono product__host">https · live</span>
            </div>
            </Win>
          </motion.article>
        )}
      </AnimatePresence>
      <div className="live-tabs">
        {products.map((p, i) => (
          <button
            key={p.id}
            className={`live-tab ${i === k ? 'is-on' : ''}`}
            style={{ '--c': p.color }}
            onClick={() => scrollToT(liveT(i))}
          >
            <span className="mono">{String(i + 1).padStart(2, '0')}</span> {p.name}
          </button>
        ))}
      </div>
    </Stage>
  )
}

/* ------------------------------ 5 · THE ARCHIVE ------------------------------ */
function Archive() {
  const k = useDerived(archiveIndex)
  const p = projects[k]
  return (
    <Stage index={5} className="stage--left">
      <div className="panel panel--narrow">
        <Kicker n={5} label="The Archive" />
        <AnimatePresence mode="wait">
          <motion.div
            key={k}
            className="project"
            style={{ '--c': p.color }}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <Win file={`projects/${slug(p.title)}.md`} meta={`${k + 1}/${projects.length}`}>
            <p className="mono project__meta">
              <span className="project__num">{String(k + 1).padStart(2, '0')}</span> · {p.category} · {p.when}
            </p>
            <h2 className="h2 project__title">{p.title}</h2>
            <p className="lead">{p.summary}</p>
            <div className="chips">
              {p.tech.map((t) => (
                <span className="chip" key={t}>
                  {t}
                </span>
              ))}
            </div>
            <div className="project__cta">
              <button className="btn btn--primary" onClick={() => setUI({ modal: k })}>
                Case file <Icon name="plus" />
              </button>
              {p.source && (
                <a className="btn btn--ghost" href={p.source} target="_blank" rel="noopener noreferrer">
                  <Icon name="github" /> Source
                </a>
              )}
              {p.live && (
                <a className="btn btn--ghost" href={p.live} target="_blank" rel="noopener noreferrer">
                  Live <Icon name="arrow" />
                </a>
              )}
            </div>
            </Win>
          </motion.div>
        </AnimatePresence>
        <nav className="reel" aria-label="Projects">
          {projects.map((pr, i) => (
            <button
              key={pr.title}
              className={`reel__b ${i === k ? 'is-on' : ''}`}
              style={{ '--c': pr.color, backgroundImage: `url("${pr.image}")` }}
              onClick={() => scrollToT(archiveT(i))}
              aria-label={pr.title}
            />
          ))}
        </nav>
      </div>
    </Stage>
  )
}

/* ------------------------------ 6 · VOICES ------------------------------ */
function Voices() {
  const k = useDerived(voiceIndex)
  const q = testimonials[k]
  return (
    <Stage index={6} className="stage--voices">
      <div className="voices">
        <Kicker n={6} label="Voices" />
        <AnimatePresence mode="wait">
          <motion.figure
            key={k}
            className="quote"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <Win file={`reviews/${slug(q.name)}.md`} meta={`${k + 1}/${testimonials.length}`}>
              <span className="quote__mark" aria-hidden="true">
                &ldquo;
              </span>
              <blockquote>{q.quote}</blockquote>
              <figcaption>
                <span className="quote__name">{q.name}</span>
                <span className="mono quote__role">{q.role}</span>
              </figcaption>
            </Win>
          </motion.figure>
        </AnimatePresence>
        <div className="dots">
          {testimonials.map((t, i) => (
            <button key={t.name} className={i === k ? 'is-on' : ''} onClick={() => scrollToT(voiceT(i))} aria-label={t.name} />
          ))}
        </div>
      </div>
    </Stage>
  )
}

/* ------------------------------ 7 · THE NEXT SCENE ------------------------------ */
function Contact() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      window.location.href = `mailto:${profile.email}`
    }
  }
  return (
    <Stage index={7} className="stage--left stage--contact">
      <div className="panel">
        <Kicker n={7} label="The Next Scene" />
        <h2 className="h1">
          <Lines>{[<>Let&apos;s make</>, <span className="grad">the sequel.</span>]}</Lines>
        </h2>
        <p className="lead rv" style={{ '--d': '0.35s' }}>
          Open to internships, full-time roles, ERP and product builds, and ambitious collaborations. The camera&apos;s
          rolling. Your move.
        </p>
        <Win file="contact.sh" meta="zsh" className="rv" style={{ '--d': '0.5s' }}>
        <div className="contact">
          <a className="contact__row" href={`mailto:${profile.email}`}>
            <span className="contact__cmd mono">
              <b>$</b> mail
            </span>
            <span className="contact__val">{profile.email}</span>
          </a>
          <button className="contact__copy mono" onClick={copy}>
            {copied ? 'copied' : 'copy'}
          </button>
          <a className="contact__row" href={`tel:${profile.phone.replace(/\s/g, '')}`}>
            <span className="contact__cmd mono">
              <b>$</b> call
            </span>
            <span className="contact__val">{profile.phone}</span>
          </a>
          <div className="contact__row">
            <span className="contact__cmd mono">
              <b>$</b> locate
            </span>
            <span className="contact__val">{profile.location}</span>
          </div>
        </div>
        </Win>
        <div className="socials rv" style={{ '--d': '0.65s' }}>
          <a className="btn btn--primary" href={`mailto:${profile.email}?subject=Hello%20Himanshu`}>
            Say hello <Icon name="arrow" />
          </a>
          <a className="btn btn--ghost" href={profile.github} target="_blank" rel="noopener noreferrer">
            <Icon name="github" /> GitHub
          </a>
          <a className="btn btn--ghost" href={profile.linkedin} target="_blank" rel="noopener noreferrer">
            <Icon name="linkedin" /> LinkedIn
          </a>
          <a className="btn btn--ghost" href={profile.resume} target="_blank" rel="noopener noreferrer">
            <Icon name="doc" /> Résumé
          </a>
        </div>
      </div>
      <footer className="credits mono">
        <span>Written &amp; directed by {profile.name}</span>
        <span>Built with React · Three.js · R3F</span>
        <span>© {new Date().getFullYear()} · All rights reserved</span>
      </footer>
    </Stage>
  )
}

export default function Stages() {
  return (
    <main className="stages">
      <Origin />
      <Mind />
      <Journey />
      <Skills />
      <Live />
      <Archive />
      <Voices />
      <Contact />
    </main>
  )
}
