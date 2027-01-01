import { useEffect } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import PageLoader from '../PageLoader'

export default function ProtectedRoute({ children }) {
  const { session, loading, configured, isAdmin, mfaRequired, signOut } = useAuth()
  const { pathname } = useLocation()
  if (!configured) return <Navigate to="/admin/login" replace />
  if (loading) return <PageLoader />
  if (!session) return <Navigate to="/admin/login" replace />
  /* Back to the same page after the code, so a password reset link still ends where it should. */
  if (mfaRequired) return <Navigate to="/admin/login" replace state={{ from: pathname }} />
  if (!isAdmin) return <SignOutNonAdmin signOut={signOut} />
  return children
}

/** Signed in but not in admin_users: sign out first (so /admin/login can't bounce back here), then explain. */
function SignOutNonAdmin({ signOut }) {
  const navigate = useNavigate()
  useEffect(() => {
    signOut().finally(() => navigate('/admin/login?denied=1', { replace: true }))
  }, [signOut, navigate])
  return <PageLoader />
}
