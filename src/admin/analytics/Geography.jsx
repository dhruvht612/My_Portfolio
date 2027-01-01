import { useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Panel } from '../ui'
import { GeographicMap } from './charts'
import { against, countryName, decimal, FEWEST, groups, number, percent, places, rank } from './data'
import { Change, NotRecorded, PageFrame, Quiet, RankingTable, ReportTable } from './parts'
import { useAnalytics } from './useAnalytics'

export default function Geography() {
  const { model, now, prev, filters, setView } = useAnalytics()
  const [picked, setPicked] = useState(null)
  const countries = useMemo(() => against(rank(now.visits, (v) => v.country), prev && rank(prev.visits, (v) => v.country)).map((c) => ({ ...c, title: countryName(c.name) })), [now, prev])
  const map = useMemo(() => new Map(countries.map((c) => [c.name, c])), [countries])
  const here = map.get(picked)
  const inside = useMemo(() => (here ? now.visits.filter((v) => v.country === here.name) : now.visits), [now, here])
  const how = here && groups({ ...now, visits: inside }, () => 'here')[0]
  const all = countries.reduce((n, c) => n + c.count, 0)
  const unknown = now.visits.length - all
  if (!model.has.country) {
    return (
      <PageFrame id="geography" sub="Which parts of the world visits come from">
        <section className="panel an-atlas empty-atlas"><GeographicMap visits={new Map()} picked={null} onPick={() => {}} /><NotRecorded what="Location is">Vercel can say roughly where a visit comes from. The tracking update keeps the country, region and city it gives, and never the visitor’s network address.</NotRecorded></section>
      </PageFrame>
    )
  }
  return (
    <PageFrame id="geography" sub="Which parts of the world visits come from" exports={['countries']}>
      <section className="panel an-atlas" aria-label="Visits by country">
        <GeographicMap visits={map} picked={here ? picked : null} onPick={setPicked} />
        <div className="an-atlas-side">
          {here ? (
            <>
              <button type="button" className="btn quiet small" onClick={() => setPicked(null)}><ArrowLeft aria-hidden />All countries</button>
              <h2>{here.title}</h2>
              <p className="an-big"><strong>{number(here.count)}</strong> visits, {percent(here.share)} {here.was === null ? null : <Change now={here.count} then={here.was} />}</p>
              <dl><div><dt>Pages a visit</dt><dd>{decimal(how.pagesPerVisit)}</dd></div><div><dt>Returning</dt><dd>{percent(how.returning)}</dd></div><div><dt>Top page</dt><dd>{rank(inside.flatMap((v) => v.pages), (p) => p.path)[0]?.name}</dd></div></dl>
              <button type="button" className="btn small" onClick={() => setView({ filters: { ...filters, country: filters.country ? '' : here.name } })}>{filters.country ? 'Stop filtering by country' : `Filter every page by ${here.title}`}</button>
            </>
          ) : (
            <>
              <h2>{countries.length} {countries.length === 1 ? 'country' : 'countries'}</h2>
              <RankingTable label="Countries" items={countries} name={(c) => c.title} onPick={setPicked} most={9} />
            </>
          )}
        </div>
      </section>
      <div className="an-duo">
        <Panel title={here ? `Regions in ${here.title}` : 'Top regions'}><RankingTable label="Regions" items={places(inside, (v) => v.region && (here ? v.region : `${v.region}, ${v.country}`))} empty="No region was given for these visits." /></Panel>
        <Panel title={here ? `Cities in ${here.title}` : 'Top cities'}>{model.has.city ? <RankingTable label="Cities" items={places(inside, (v) => v.city && (here ? v.city : `${v.city}, ${v.country}`))} empty="No city was given for these visits." /> : <Quiet>Cities are not recorded.</Quiet>}</Panel>
      </div>
      <Panel title="Countries compared"><ReportTable kind="countries" without={['visitors']} /></Panel>
      <p className="an-note">Location is a guess from the network, so a VPN or a phone network can place someone in the wrong city. Regions and cities with fewer than {FEWEST} visitors are only shown together.{unknown ? ` ${number(unknown)} visits have no location.` : ''}</p>
    </PageFrame>
  )
}
