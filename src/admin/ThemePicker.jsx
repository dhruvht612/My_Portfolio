import { useStore } from './store'
import { THEMES, themeOf } from './themes'

/** The theme choices on the Settings page. Each preview is a tiny page in that theme's colours. */
export default function ThemePicker() {
  const { prefs, setPref } = useStore()
  const current = themeOf(prefs.theme)
  return (
    <div className="backdrop-pick theme-pick" role="group" aria-label="Theme">
      {THEMES.map((t) => (
        <button key={t.id} type="button" aria-pressed={t === current} onClick={() => setPref({ theme: t.id })}>
          <span className="theme-mini" style={{ background: t.page }} aria-hidden>
            <i style={{ background: t.card }} /><i style={{ background: t.ink }} /><i style={{ background: t.accent }} /><i style={{ background: t.card }} /><i style={{ background: t.card }} />
          </span>
          {t.name}
        </button>
      ))}
    </div>
  )
}
