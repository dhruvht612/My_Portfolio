/* The analytics section: its pages, in order. `id` is the route under /admin/analytics. */
export const BASE = '/admin/analytics'
export const SECTIONS = [
  { title: 'Overview', items: [{ id: '', label: 'Dashboard', title: 'Analytics' }] },
  { title: 'Performance', items: [{ id: 'traffic', label: 'Traffic' }, { id: 'pages', label: 'Pages' }, { id: 'audience', label: 'Audience' }, { id: 'acquisition', label: 'Acquisition' }] },
  { title: 'Behaviour', items: [{ id: 'devices', label: 'Devices' }, { id: 'engagement', label: 'Engagement' }, { id: 'geography', label: 'Geography' }] },
  { title: 'Monitoring', items: [{ id: 'realtime', label: 'Realtime' }, { id: 'reports', label: 'Reports' }] },
]
export const PAGES = SECTIONS.flatMap((s) => s.items)
export const pathOf = (id) => (id ? `${BASE}/${id}` : BASE)
export const pageAt = (pathname) => PAGES.find((p) => pathOf(p.id) === pathname.replace(/\/+$/, ''))
