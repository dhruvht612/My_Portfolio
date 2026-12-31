import { useState } from 'react'
import { CircleAlert, CircleCheck, EyeOff, Star } from 'lucide-react'
import { splitTitle } from '../components/futuristic/portfolioSystems'
import { initials } from './experienceData'
import { gapText, missing } from './insights'

/* Folder outlines. The folder keeps one proportion (400 by 320), so these scale without distorting. */
const BACK = 'M16 34H122C142 34 144 60 166 60H384A16 16 0 0 1 400 76V304A16 16 0 0 1 384 320H16A16 16 0 0 1 0 304V50A16 16 0 0 1 16 34Z'
const FRONT = 'M16 0H188C210 0 212 28 236 28H384A16 16 0 0 1 400 44V188A16 16 0 0 1 384 204H16A16 16 0 0 1 0 188V16A16 16 0 0 1 16 0Z'

/** Shared shapes. Rendered once by whatever shows folders. */
export function FolderShapes() {
  return (
    <svg width="0" height="0" className="fd-defs" aria-hidden>
      <clipPath id="fd-front" clipPathUnits="objectBoundingBox"><path d={FRONT} transform={`scale(${1 / 400} ${1 / 204})`} /></clipPath>
      <linearGradient id="fd-edge" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" className="fd-edge-lit" /><stop offset="0.45" className="fd-edge-dim" /><stop offset="1" className="fd-edge-low" /></linearGradient>
    </svg>
  )
}

/* Bundled screenshots come in two widths; uploaded images in one. */
const sizes = (src) => (/^\/images\/projects\/.*-480\.webp$/.test(src) ? { srcSet: `${src} 480w, ${src.replace('-480.webp', '.webp')} 1440w`, sizes: '(min-width: 1200px) 24vw, 70vw' } : {})

function Sheets({ p, name }) {
  const [broken, setBroken] = useState('')
  return (
    <>
      <span className="fd-sheet fd-spec">
        <b>{p.tech.length ? 'Built with' : 'No technologies'}</b>
        {p.tech.slice(0, 5).map((t) => <i key={t}>{t}</i>)}
      </span>
      <span className="fd-sheet fd-shot">
        {p.image && broken !== p.image
          ? <img src={p.image} {...sizes(p.image)} alt="" width="480" height="300" loading="lazy" decoding="async" onError={() => setBroken(p.image)} />
          : <span className="fd-initials"><b>{initials(name)}</b><i>{p.image ? 'Image did not load' : 'No image yet'}</i></span>}
      </span>
    </>
  )
}

/** A project drawn as a folder. Only spans, so it can sit inside a button. */
export default function Folder({ p, look = 0 }) {
  const { name, tagline } = splitTitle(p.title)
  const gaps = missing('projects', p)
  const Icon = p.hidden ? EyeOff : gaps.length ? CircleAlert : CircleCheck
  return (
    <span className="fd" data-look={look % 3} data-hidden={p.hidden || undefined}>
      <svg className="fd-back" viewBox="0 0 400 320" aria-hidden><path d={BACK} /></svg>
      <span className="fd-sheets" aria-hidden><Sheets p={p} name={name} /></span>
      <span className="fd-front">
        <span className="fd-glass" />
        <svg className="fd-edge" viewBox="0 0 400 204" aria-hidden><path d={FRONT} /></svg>
        <span className="fd-tab">{p.badge || p.categories[0] || 'Project'}</span>
        <span className="fd-text">
          <strong>{name || 'Untitled project'}{p.featured ? <Star className="star" aria-label="Featured" /> : null}</strong>
          {tagline ? <span className="fd-tagline">{tagline}</span> : null}
          <span className="fd-about">{p.description}</span>
          <span className="fd-tech">{p.tech.slice(0, 4).join(', ') || 'No technologies'}</span>
          <span className="fd-state" data-state={p.hidden ? 'hidden' : gaps.length ? 'gaps' : 'complete'}><Icon aria-hidden />{gaps.length ? gapText('projects', p) : 'Complete'}</span>
        </span>
      </span>
    </span>
  )
}

export function EmptyFolder() {
  return <svg className="fd-ghost" viewBox="0 0 400 320" aria-hidden><path d={BACK} /></svg>
}
