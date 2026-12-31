import { useLayoutEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import { Navigate, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '../hooks/useToast'
import Analytics from './Analytics'
import Certifications from './Certifications'
import { Blog, BlogEditor, Education, Messages } from './ContentPages'
import Dashboard from './Dashboard'
import Experiences from './Experiences'
import Github from './Github'
import Observatory from './Observatory'
import Profile from './Profile'
import Projects from './Projects'
import Releases from './Releases'
import Shell from './Shell'
import Skills from './Skills'
import { StoreContext, useCreateStore } from './store'
import { Account, Logs, Notifications, Settings } from './SystemPages'
import { themeOf } from './themes'
import './admin.css'
import './themes.css'

/** The signed-in admin. src/App.jsx only renders it inside ProtectedRoute. */
export default function AdminApp() {
  return <ToastProvider><Admin /></ToastProvider>
}

function Admin() {
  const store = useCreateStore()
  const { density, motion, theme } = store.prefs
  /* On the root element so the page behind is themed too. Taken off on leaving: the public site has its own themes. */
  useLayoutEffect(() => {
    const { id, page } = themeOf(theme)
    const root = document.documentElement
    const meta = document.querySelector('meta[name="theme-color"]')
    const before = meta?.getAttribute('content')
    root.dataset.adminTheme = id
    meta?.setAttribute('content', page)
    return () => {
      delete root.dataset.adminTheme
      if (before) meta.setAttribute('content', before)
    }
  }, [theme])
  return (
    <StoreContext.Provider value={store}>
      <MotionConfig reducedMotion={motion === 'reduced' ? 'always' : 'user'}>
        <div className="admin" data-density={density} data-motion={motion}>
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
              <Route path="education" element={<Education />} />
              <Route path="github" element={<Github />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="system-health" element={<Observatory />} />
              <Route path="cicd" element={<Releases />} />
              <Route path="logs" element={<Logs />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="settings" element={<Settings />} />
              <Route path="account" element={<Account />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Routes>
        </div>
      </MotionConfig>
    </StoreContext.Provider>
  )
}
