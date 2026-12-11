import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { projects } from '../data'
import { setUI, useUI } from '../store'
import { Icon } from './Icons'

export default function ProjectModal() {
  const index = useUI((s) => s.modal)
  const p = index != null ? projects[index] : null

  useEffect(() => {
    if (index == null) return
    const onKey = (e) => {
      if (e.key === 'Escape') setUI({ modal: null })
      if (e.key === 'ArrowRight') setUI({ modal: (index + 1) % projects.length })
      if (e.key === 'ArrowLeft') setUI({ modal: (index - 1 + projects.length) % projects.length })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index])

  return (
    <AnimatePresence>
      {p && (
        <motion.div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-label={p.title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setUI({ modal: null })}
        >
          <motion.article
            className="modal__card"
            style={{ '--c': p.color }}
            initial={{ y: 60, scale: 0.94, rotateX: 12, opacity: 0 }}
            animate={{ y: 0, scale: 1, rotateX: 0, opacity: 1 }}
            exit={{ y: 40, scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal__media" style={{ backgroundImage: `url("${p.image}")` }}>
              <span className="mono modal__badge">
                CASE FILE {String(index + 1).padStart(2, '0')} · {p.category}
              </span>
            </div>
            <div className="modal__body">
              <p className="mono modal__when">{p.when}</p>
              <h3 className="h2">{p.title}</h3>
              <p className="lead">{p.summary}</p>
              <ul className="ticks">
                {p.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
              <div className="chips">
                {p.tech.map((t) => (
                  <span key={t} className="chip">
                    {t}
                  </span>
                ))}
              </div>
              <div className="modal__cta">
                {p.source && (
                  <a className="btn btn--primary" href={p.source} target="_blank" rel="noopener noreferrer">
                    <Icon name="github" /> View source
                  </a>
                )}
                {p.live && (
                  <a className="btn btn--ghost" href={p.live} target="_blank" rel="noopener noreferrer">
                    Visit site <Icon name="arrow" />
                  </a>
                )}
              </div>
            </div>
            <button className="modal__close" onClick={() => setUI({ modal: null })} aria-label="Close">
              <Icon name="close" size={20} />
            </button>
          </motion.article>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
