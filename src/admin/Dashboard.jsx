import { CONTENT } from './config'
import { finishedCount } from './insights'
import { useStore } from './store'
import DashboardBoard from './Widgets'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function Dashboard() {
  const { db } = useStore()
  const open = CONTENT.reduce((n, t) => { const c = finishedCount(db, t); return n + c.total - c.finished }, 0)
  const unread = db.messages.filter((m) => m.unread).length
  const status = [
    open ? `${open} ${open === 1 ? 'item needs' : 'items need'} a little more` : 'Every item is finished',
    unread ? `${unread} ${unread === 1 ? 'message is' : 'messages are'} waiting for a reply` : 'no messages are waiting',
  ].join(', and ')

  return (
    <>
      <header className="dash-head">
        <h1 tabIndex={-1}>{greeting()}, {db.profile.name.split(' ')[0]}</h1>
        <p>{status}.</p>
      </header>
      <DashboardBoard />
    </>
  )
}
