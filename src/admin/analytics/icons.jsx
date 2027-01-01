/* The section's own icons. Each one is a small drawing of what its page looks like. */
const DRAWINGS = {
  '': <><rect x="2" y="2" width="12" height="4" rx="1" /><rect x="2" y="8" width="7" height="6" rx="1" /><path d="M11.5 8.5v5M14 8.5v5" /></>,
  traffic: <><path d="M2 11l3.2-4 2.8 2.4L14 3" /><path d="M2 14h12" opacity=".5" /></>,
  pages: <><path d="M5 2h6l3 3v6.5" opacity=".5" /><rect x="2" y="5" width="8.5" height="9" rx="1" /><path d="M4.5 8.5h3.5M4.5 11h2" /></>,
  audience: <><circle cx="5.5" cy="5.5" r="2.5" /><path d="M1.5 13.5c0-2.4 1.8-4 4-4s4 1.6 4 4" /><path d="M11 3.4a2.4 2.4 0 010 4.3M12 10c1.6.5 2.5 1.8 2.5 3.5" opacity=".6" /></>,
  acquisition: <><path d="M2 3c4 0 4 5 8 5M2 13c4 0 4-5 8-5" /><path d="M2 8h12M11.5 5.5L14 8l-2.5 2.5" /></>,
  devices: <><rect x="1.5" y="3" width="9" height="7" rx="1" /><path d="M4 13h4" /><rect x="11" y="6" width="3.5" height="7" rx="1" /></>,
  engagement: <><path d="M6.5 6.5l7 2.6-3 1.4-1.4 3z" /><path d="M5.5 2v1.6M2 5.5h1.6M3 3l1.1 1.1" /></>,
  geography: <><circle cx="8" cy="8" r="6" /><path d="M2 8h12M8 2c2.2 2 2.2 10 0 12M8 2c-2.2 2-2.2 10 0 12" opacity=".6" /></>,
  realtime: <><circle cx="8" cy="8" r="1.6" fill="currentColor" /><path d="M5 11a4.2 4.2 0 010-6M11 5a4.2 4.2 0 010 6" /><path d="M2.8 13.2a7.4 7.4 0 010-10.4M13.2 2.8a7.4 7.4 0 010 10.4" opacity=".5" /></>,
  reports: <><path d="M3 2h7l3 3v9H3z" /><path d="M8 6.5v4M6 9l2 2 2-2" /></>,
}
export default function SectionIcon({ id }) {
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{DRAWINGS[id]}</svg>
}
