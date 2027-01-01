import { Data, Reset, Shortcuts } from './Advanced'
import { Backgrounds, Interface, Motion, Presets, Themes } from './Appearance'
import { SaveStatus } from './controls'
import Frame from './Frame'
import { PreviewIcon } from './nav'
import { ContactForm, PublicSite } from './Site'
import { useLook } from './useLook'
import { Dashboards, Opening, Sidebar } from './Workspace'

export default function Settings() {
  const { save, error, trial, retry, setPreviewing } = useLook()
  return (
    <Frame title="Settings" sub="Your website’s switches, and an admin that looks and works your way"
      actions={<><SaveStatus save={{ how: save, error }} trial={trial} retry={retry} /><button type="button" className="btn" onClick={() => setPreviewing(true)}><PreviewIcon aria-hidden />Preview appearance</button></>}>
      <PublicSite /><ContactForm />
      <Presets /><Themes /><Backgrounds /><Interface /><Motion />
      <Sidebar /><Opening /><Dashboards />
      <Reset /><Shortcuts /><Data />
    </Frame>
  )
}
