import { Link } from 'react-router-dom'
import { SlidersHorizontal } from 'lucide-react'
import { CHOICES } from '../prefs'
import { THEMES } from '../themes'
import { Menu } from '../ui'
import { Pick } from './controls'
import { Swatch } from './Mini'
import { PreviewIcon } from './nav'
import { useLook } from './useLook'

/** In the nav bar. The same preferences as the Settings page, so each always shows what the other did. */
export default function QuickSettings() {
  const { prefs, setPref, setPreviewing } = useLook()
  return (
    <Menu label="Quick settings" rootClass="quick-set" className="icon-btn" panelClass="st-quick" stay trigger={<SlidersHorizontal aria-hidden />}>
      <h3>Theme</h3>
      <div className="themes" role="group" aria-label="Theme">
        {THEMES.map((t) => <button key={t.id} type="button" aria-pressed={t.id === prefs.theme} onClick={() => setPref({ theme: t.id })}><i style={{ background: t.page, borderColor: t.muted }}><b style={{ background: t.ink }} /></i>{t.name}</button>)}
      </div>
      <h3>Background</h3>
      <div className="grounds" role="group" aria-label="Background">
        {CHOICES.backdrop[1].map(([name]) => <button key={name} type="button" title={name} aria-label={name} aria-pressed={name === prefs.backdrop} onClick={() => setPref({ backdrop: name })}><Swatch prefs={{ ...prefs, backdrop: name }} /></button>)}
      </div>
      <div className="line"><span>Motion</span><Pick of="motion" value={prefs.motion} onChange={(motion) => setPref({ motion })} /></div>
      <div className="line"><span>Sidebar</span><Pick of="collapsed" value={prefs.collapsed} onChange={(collapsed) => setPref({ collapsed })} /></div>
      <hr />
      <button type="button" data-close onClick={() => setPreviewing(true)}><PreviewIcon aria-hidden />Preview appearance</button>
      <Link to="/admin/settings"><SlidersHorizontal aria-hidden />All settings</Link>
    </Menu>
  )
}
