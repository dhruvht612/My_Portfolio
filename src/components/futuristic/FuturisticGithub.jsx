import { useState } from 'react'
import { useGithub } from '../../hooks/useGithub'
import { formatDay, formatNumber, timeAgo } from '../../lib/github'
import GithubHeatmap from './GithubHeatmap'
import { ArrowIcon, HudCorners, SectionHead, SplitHeading } from './shared'

const LANG_TONES = ['#3ddc84', '#3d8bff', '#8fbaff', '#e6edf6', '#ff4a3a', '#a7b4c6', '#4b5a70']
const KIND = { commit: 'Commit', pr: 'Pull req', review: 'Review', issue: 'Issue', repo: 'Repo', branch: 'Branch', tag: 'Tag', release: 'Release', fork: 'Fork', star: 'Star' }

/* Scene 2.1, beside the project network: live telemetry from GitHub. Every
   figure comes from /api/github; where GitHub gave nothing the panel says
   "unavailable" rather than showing a zero it never reported. */
export default function FuturisticGithub() {
  const overview = useGithub('scope=overview')
  const activity = useGithub('scope=activity')
  const [year, setYear] = useState('')
  const yearCal = useGithub(year ? `scope=calendar&year=${year}` : null)

  const o = overview.data
  const cal = year ? yearCal : overview
  const contrib = year ? yearCal.data?.contributions : o?.contributions
  const profileUrl = o?.profile.url ?? 'https://github.com/dhruvht612'
  const status = overview.loading ? 'Connecting…' : o ? `Synced ${timeAgo(o.fetchedAt)}${o.stale ? ' · cached' : ''}` : 'Link offline'

  return (
    <section className="sec gh" id="github" data-cam="2" data-name="Telemetry" aria-labelledby="github-title">
      <SectionHead num="2.1" label="Telemetry" right={status} />
      <div className="gh-intro">
        <SplitHeading id="github-title" className="display h-sec" lines={['The build log,', 'streamed live', 'from GitHub.']} />
        <p className="body-lg" data-rv="up">
          Commits, pull requests and new repositories, pulled from the GitHub API and refreshed through the day. Nothing
          on this panel is typed in by hand.
        </p>
      </div>

      <div className="gh-top">
        <Profile state={overview} />
        <Stats state={overview} />
      </div>

      <div className="gh-panel gh-cal-panel" data-rv="up" aria-busy={cal.loading || undefined}>
        <HudCorners />
        <div className="gh-panel-head">
          <h3 className="gh-h">
            {contrib ? (
              <><b>{formatNumber(contrib.total)}</b> contributions {year ? `in ${year}` : 'in the last 12 months'}</>
            ) : 'Contribution calendar'}
          </h3>
          {o?.contributions?.years?.length ? (
            <label className="gh-select">
              <span className="mono">Range</span>
              <select value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">Last 12 months</option>
                {o.contributions.years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
          ) : null}
        </div>
        {contrib ? (
          <>
            <GithubHeatmap key={`${contrib.from}${contrib.to}`} days={contrib.days} label={`GitHub contributions, ${formatDay(contrib.from)} to ${formatDay(contrib.to)}`} />
            <div className="gh-cal-foot">
              <p className="gh-breakdown">
                {formatNumber(contrib.commits)} commits · {formatNumber(contrib.pullRequests)} pull requests · {formatNumber(contrib.issues)} issues · {formatNumber(contrib.reviews)} reviews
              </p>
              <div className="gh-legend" aria-hidden="true">
                <span>Less</span>
                {[0, 1, 2, 3, 4].map((l) => <span key={l} className="gh-day" data-level={l} />)}
                <span>More</span>
              </div>
            </div>
          </>
        ) : cal.loading ? (
          <div className="gh-skel gh-skel--cal"><span className="sr-only">Loading contribution calendar</span></div>
        ) : (
          <Unavailable what="Contribution calendar" />
        )}
      </div>

      <div className="gh-bottom">
        <Languages state={overview} />
        <Activity state={activity} />
      </div>

      <div className="gh-cta" data-rv="up">
        <a className="arrowlink" href={profileUrl} target="_blank" rel="noreferrer">
          <span>Open the full log on GitHub</span><span className="ar"><ArrowIcon /></span>
        </a>
      </div>
    </section>
  )
}

function Unavailable({ what }) {
  return <p className="gh-empty"><span className="dot" aria-hidden="true" />{what} unavailable right now. Shown as unavailable, not as zero.</p>
}

function Profile({ state }) {
  const p = state.data?.profile
  return (
    <div className="gh-panel gh-profile" data-rv="up" aria-busy={state.loading || undefined}>
      <HudCorners />
      {p ? (
        <>
          <img src={p.avatarUrl} alt="" width="72" height="72" loading="lazy" decoding="async" />
          <div>
            <h3 className="gh-name">{p.name}</h3>
            <a className="gh-login" href={p.url} target="_blank" rel="noreferrer">@{p.login}</a>
            {p.bio ? <p className="gh-bio">{p.bio}</p> : null}
            {p.createdAt ? <p className="mono">On GitHub since {formatDay(p.createdAt, { year: 'numeric' })}</p> : null}
          </div>
        </>
      ) : state.loading ? (
        <div className="gh-skel"><span className="sr-only">Loading GitHub profile</span></div>
      ) : (
        <Unavailable what="Profile" />
      )}
    </div>
  )
}

function Stats({ state }) {
  const o = state.data
  const value = (v) => (state.loading ? '…' : v == null ? '—' : typeof v === 'number' ? formatNumber(v) : v)
  const stats = [
    ['Contributions', 'last 12 months', o?.contributions?.total],
    ['Commits', 'last 30 days', o?.totals.commits30d],
    ['Public repos', 'on profile', o?.totals.publicRepos],
    ['Stars', 'on own repos', o?.totals.stars],
    ['Forks', 'of own repos', o?.totals.forks],
    ['Top language', o?.languages.basis === 'bytes' ? 'by code size' : 'by repo count', o?.languages.items[0]?.name],
  ]
  return (
    <ul className="gh-stats" aria-label="GitHub statistics" aria-busy={state.loading || undefined}>
      {stats.map(([k, sub, v]) => (
        <li key={k} className="gh-stat" data-rv="up">
          <span className="gh-stat-v">{value(v)}</span>
          <span className="gh-stat-k">{k}<i>{!state.loading && v == null ? 'unavailable' : sub}</i></span>
        </li>
      ))}
    </ul>
  )
}

function Languages({ state }) {
  const l = state.data?.languages
  return (
    <div className="gh-panel gh-langs" data-rv="up" aria-busy={state.loading || undefined}>
      <HudCorners />
      <h3 className="gh-h">Languages</h3>
      {l?.items.length ? (
        <>
          <div className="gh-lang-bar" aria-hidden="true">
            {l.items.map((x, i) => <span key={x.name} style={{ flexGrow: x.share, background: LANG_TONES[i] }} />)}
          </div>
          <ul className="gh-lang-list">
            {l.items.map((x, i) => (
              <li key={x.name}>
                <span className="sw" style={{ background: LANG_TONES[i] }} aria-hidden="true" />
                <span className="n">{x.name}</span>
                <span className="p">{(x.share * 100).toFixed(1)}%</span>
              </li>
            ))}
          </ul>
          <p className="mono gh-note">{l.basis === 'bytes' ? 'Share of code across public repositories' : 'Share of public repositories by primary language'}</p>
        </>
      ) : state.loading ? (
        <div className="gh-skel"><span className="sr-only">Loading languages</span></div>
      ) : l ? (
        <p className="gh-empty">No language data on public repositories yet.</p>
      ) : (
        <Unavailable what="Language breakdown" />
      )}
    </div>
  )
}

function Activity({ state }) {
  const a = state.data
  return (
    <div className="gh-panel gh-activity" data-rv="up" aria-busy={state.loading || undefined}>
      <HudCorners />
      <h3 className="gh-h">Recent activity</h3>
      {a?.items.length ? (
        <ol className="gh-feed">
          {a.items.map((it) => (
            <li key={`${it.kind}${it.id}`}>
              <a href={it.url} target="_blank" rel="noreferrer">
                <span className="gh-kind" data-kind={it.kind}>{KIND[it.kind] ?? it.kind}</span>
                <span className="gh-feed-main">
                  <span className="gh-feed-label">{it.label} <span className="gh-feed-repo">{it.repo.replace(`${a.username}/`, '')}</span></span>
                  {it.text ? <span className="gh-feed-text">{it.text}</span> : null}
                </span>
                <time dateTime={it.at} title={formatDay(it.at)}>{timeAgo(it.at)}</time>
              </a>
            </li>
          ))}
        </ol>
      ) : state.loading ? (
        <div className="gh-skel gh-skel--feed"><span className="sr-only">Loading recent activity</span></div>
      ) : a ? (
        <p className="gh-empty">No public activity in the last 90 days.</p>
      ) : (
        <Unavailable what="Activity feed" />
      )}
      {a?.partial ? <p className="mono gh-note">Some GitHub sources didn&apos;t respond; this list may be incomplete.</p> : null}
    </div>
  )
}
