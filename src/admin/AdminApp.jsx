import { lazy, Suspense, useLayoutEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '../hooks/useToast'
import Certifications from './Certifications'
import { Blog, BlogEditor, Messages } from './ContentPages'
import Dashboard from './Dashboard'
import Experiences from './Experiences'
import Github from './Github'
import Observatory from './Observatory'
import { lookColours, unwear, wear } from './prefs'
import Profile from './Profile'
import Projects from './Projects'
import Releases from './Releases'
import Shell from './Shell'
import Skills from './Skills'
import { StoreContext, useCreateStore } from './store'
import { Logs, Notifications } from './SystemPages'
import './admin.css'
import './themes.css'

const Account = lazy(() => import('./settings/Account'))
const Analytics = lazy(() => import('./analytics/AnalyticsLayout'))
const Education = lazy(() => import('./Education'))
const Settings = lazy(() => import('./settings/Settings'))
const later = (page) => <Suspense fallback={<div className="skeleton" style={{ height: 480 }} />}>{page}</Suspense>

/** The signed-in admin. src/App.jsx only renders it inside ProtectedRoute. */
export default function AdminApp() {
  return <ToastProvider><Admin /></ToastProvider>
}

function Admin() {
  const store = useCreateStore()
  const { prefs } = store
  const { density, hints, motion, tables } = prefs
  /* On the root element so the page behind is themed too. Taken off on leaving: the public site has its own themes. */
  useLayoutEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    const before = meta?.getAttribute('content')
    return () => {
      unwear(document.documentElement)
      if (before) meta.setAttribute('content', before)
    }
  }, [])
  useLayoutEffect(() => {
    wear(document.documentElement, prefs)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', lookColours(prefs).page)
  }, [prefs])
  return (
    <StoreContext.Provider value={store}>
      <MotionConfig reducedMotion={motion === 'reduced' ? 'always' : 'user'}>
        <div className="admin" data-density={density} data-tables={tables} data-motion={motion} data-hints={hints ? undefined : 'off'}>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<Dashboard />} />
              <Route path="profile" element={<Profile />} />
              <Route path="experiences" element={<Experiences />} />
              <Route path="projects" element={<Projects />} />
              <Route path="skills" element={<Skills />} />
              <Route path="certifications" element={<Certifications />} />
              <Route path="blog" element={<Blog />} />
              <Route path="blog/new" element={<BlogEditor />} />
              <Route path="blog/edit/:id" element={<BlogEditor />} />
              <Route path="messages" element={<Messages />} />
              <Route path="education" element={later(<Education />)} />
              <Route path="github" element={<Github />} />
              <Route path="analytics/*" element={later(<Analytics />)} />
              <Route path="system-health" element={<Observatory />} />
              <Route path="cicd" element={<Releases />} />
              <Route path="logs" element={<Logs />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="settings" element={later(<Settings />)} />
              <Route path="account" element={later(<Account />)} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Routes>
        </div>
      </MotionConfig>
    </StoreContext.Provider>
  )
}
