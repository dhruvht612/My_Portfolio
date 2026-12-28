import { useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import PageLoader from '../PageLoader'

export default function ProtectedRoute({ children }) {
  const { session, loading, configured, isAdmin, mfaRequired, signOut } = useAuth()
  if (!configured) return <Navigate to="/admin/login" replace />
  if (loading) return <PageLoader />
  if (!session || mfaRequired) return <Navigate to="/admin/login" replace />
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
