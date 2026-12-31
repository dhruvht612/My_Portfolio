import { useState } from 'react'
import { useReducedMotionConfig } from 'framer-motion'
import { ExternalLink, Plus } from 'lucide-react'
import { useGithub } from '../hooks/useGithub'
import { repoFor } from '../lib/github'
import ApiHealth from './ApiHealth'
import ContributionSkyline from './ContributionSkyline'
import { useStore } from './store'
import { Ago, Empty, Meter, PageHead, Panel } from './ui'
import './github.css'

const FIRST = 8

/** Figures GitHub did not give are left out or said to be unavailable, never shown as zero. */
function Figures({ rows }) {
  const known = rows.filter(([, v]) => v != null)
  return known.length ? <dl className="figures gh-figures">{known.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.toLocaleString('en-US')}</dd></div>)}</dl> : null
}

const waiting = (height) => <div className="skeleton" style={{ height }}><span className="sr-only">Loading from GitHub</span></div>
const REASONS = { rate_limited: 'GitHub is limiting requests for now. Try again in an hour.', not_json: 'The GitHub endpoint is not running here.' }
const Failed = ({ error }) => <Empty title="GitHub did not answer">{REASONS[error?.code] ?? 'Reload the page to try again.'}</Empty>

function Repos({ overview }) {
  const { db, openEditor } = useStore()
  const [query, setQuery] = useState('')
  const [all, setAll] = useState(false)
  const projects = new Map(db.projects.map((p) => [repoFor(p.code, overview)?.name, p]))
  const q = query.trim().toLowerCase()
  const found = overview.repos.filter((r) => `${r.name} ${r.description ?? ''} ${r.language ?? ''}`.toLowerCase().includes(q))
  const list = all ? found : found.slice(0, FIRST)
  return (
    <>
      <input type="search" className="gh-search" placeholder="Search repositories" aria-label="Search repositories" value={query} onChange={(e) => setQuery(e.target.value)} />
      {list.length ? (
        <ul className="gh-repos">
          {list.map((r) => {
            const project = projects.get(r.name)
            return (
              <li key={r.name}>
                <a className="txt" href={r.url} target="_blank" rel="noreferrer"><strong>{r.name}</strong><span>{r.description || 'No description'}</span></a>
                <span className="gh-meta">{r.language ? <span>{r.language}</span> : null}<Ago at={r.pushedAt} /></span>
                {project
                  ? <button type="button" className="btn small quiet" aria-label={`In your projects, edit ${project.title}`} onClick={() => openEditor('projects', project)}>In your projects</button>
                  : <button type="button" className="btn small" aria-label={`Add as project, ${r.name}`} onClick={() => openEditor('projects', { title: r.name, description: r.description ?? '', code: r.url, tech: r.language ? [r.language] : [], hidden: true })}><Plus aria-hidden />Add as project</button>}
              </li>
            )
          })}
        </ul>
      ) : <Empty title="No repository matches" />}
      {found.length > FIRST ? <button type="button" className="btn" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${found.length}`}</button> : null}
    </>
  )
}

export default function Github() {
  const { data: o, loading, error } = useGithub('scope=overview')
  const activity = useGithub('scope=activity')
  const still = useReducedMotionConfig()
  const c = o?.contributions
  return (
    <>
      <PageHead title="GitHub" sub={o ? <>@{o.username}, updated <Ago at={o.fetchedAt} /></> : loading ? 'Connecting to GitHub' : 'Not connected'}>
        <a className="btn" href={o?.profile.url ?? 'https://github.com/dhruvht612'} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />Open GitHub</a>
      </PageHead>
      <div className="stack">
        <ApiHealth />
        {loading ? waiting(560) : !c ? <Panel title="Contributions">{o ? <Empty title="Contributions are not connected">Add GITHUB_TOKEN to the server settings to show them.</Empty> : <Failed error={error} />}</Panel> : (
          <div className="skyline">
            <ContributionSkyline
              data={c.days}
              endDate={c.to}
              duration={still ? 1 : 1300}
            />
          </div>
        )}
        {loading || !o ? null : (
          <Panel title="The year in numbers">
            <Figures rows={[['Commits', c?.commits], ['Pull requests', c?.pullRequests], ['Issues', c?.issues], ['Reviews', c?.reviews], ['Public repositories', o?.totals.publicRepos], ['Stars', o?.totals.stars], ['Followers', o?.profile.followers]]} />
          </Panel>
        )}
        <Panel title="Repositories" sub="Most recently updated first">
          {o ? <Repos overview={o} /> : loading ? waiting(320) : <Failed error={error} />}
        </Panel>
        <div className="cols">
          <Panel title="Recent activity">
            {activity.loading ? waiting(280) : activity.data?.items.length ? (
              <ul className="gh-activity">
                {activity.data.items.slice(0, 8).map((i) => (
                  <li key={i.id}><a className="txt" href={i.url} target="_blank" rel="noreferrer"><strong>{i.text || i.label}</strong><span>{i.text ? `${i.label} in ` : ''}{i.repo.split('/')[1]}</span></a><Ago at={i.at} /></li>
                ))}
              </ul>
            ) : activity.error ? <Failed error={activity.error} /> : <Empty title="No recent public activity" />}
          </Panel>
          <Panel title="Languages" sub={o ? (o.languages.basis === 'bytes' ? 'By amount of code in public repositories' : 'By number of public repositories') : null}>
            {o?.languages.items.length ? (
              <ul className="bars">{o.languages.items.map((l) => <li key={l.name}><span>{l.name}</span><span>{Math.round(l.share * 100) || 'Under 1'}%</span><Meter value={l.share * 100} label={`${l.name}, ${Math.round(l.share * 100)}%`} /></li>)}</ul>
            ) : loading ? waiting(280) : o ? <Empty title="No languages found" /> : <Failed error={error} />}
          </Panel>
        </div>
      </div>
    </>
  )
}
