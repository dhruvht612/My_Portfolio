import { useMemo } from 'react'
import { countryName, eventName, pageName } from './data'
import { useAnalytics } from './useAnalytics'

const place = (visit) => [visit?.source === 'Direct' ? 'came directly' : visit && `from ${visit.source}`, visit?.country && `in ${countryName(visit.country)}`].filter(Boolean).join(', ')
/** The newest pageviews and events together, as EventTimeline items. No visitor ids. */
export function latest(views, events, most) {
  const from = (list, make) => list.slice(-most).map(make)
  return [
    ...from(views, (v) => ({ id: `v${v.at}${v.path}${v.visitor}`, at: v.at, kind: 'view', title: `Opened ${pageName(v.path)}`, detail: place(v.visit) })),
    ...from(events.filter((e) => e.name !== 'scroll_depth'), (e) => ({ id: `e${e.at}${e.name}${e.visitor}`, at: e.at, kind: 'event', title: `${eventName(e.name)}${e.label ? `: ${e.label}` : ''}`, detail: `on ${pageName(e.path)}` })),
  ].sort((a, b) => b.at - a.at).slice(0, most)
}
export function useTimeline(most) {
  const { now } = useAnalytics()
  return useMemo(() => latest(now.views, now.events, most), [now, most])
}
