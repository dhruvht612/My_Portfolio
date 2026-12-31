import { rank } from './skillData'

/** Proficiency as a star: hollow, dotted, or solid with a halo. Dashed when none is set. */
export default function SkillMark({ level }) {
  const r = rank(level)
  return (
    <svg className="sk-mark" viewBox="0 0 24 24" aria-hidden>
      {r === 3 ? <circle className="halo" cx="12" cy="12" r="10" /> : null}
      <circle className={r === 3 ? 'solid' : 'ring'} cx="12" cy="12" r="6" strokeDasharray={r ? undefined : '2.5 2.2'} />
      {r === 2 ? <circle className="solid" cx="12" cy="12" r="2.6" /> : null}
    </svg>
  )
}
