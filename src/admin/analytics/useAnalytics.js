import { createContext, useContext, useMemo } from 'react'
import { useStore } from '../store'
import { NO_FILTERS, rangeOf } from './data'

export const AnalyticsContext = createContext(null)
/** What every analytics page is given; see AnalyticsLayout. */
export const useAnalytics = () => useContext(AnalyticsContext)

/** The dates, comparison and filters, kept with the other preferences so they hold across pages and visits. */
export function useView() {
  const { prefs, setPref } = useStore()
  const saved = prefs.analytics
  return useMemo(() => {
    const view = { compare: true, ...saved, filters: { ...NO_FILTERS, ...saved?.filters } }
    return { ...view, range: rangeOf(view), setView: (change) => setPref({ analytics: { ...saved, ...change } }) }
  }, [saved, setPref])
}
