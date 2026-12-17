import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../auth'
import { Splash } from './Brand'
import { Alert, Button } from './ui'

export default function Protected({ admin = false, userOnly = false }) {
  const { session, profile, profileError, signOut, leftOnPurpose } = useAuth()

  if (session === undefined) return <Splash />
  if (!session) return <Navigate to={leftOnPurpose ? '/' : '/login'} replace />

  if (profileError || (profile && !profile.is_active)) {
    return (
      <div className="mx-auto mt-20 max-w-md p-4 text-center">
        <Alert>{profileError || 'Akun kamu dinonaktifkan. Hubungi admin.'}</Alert>
        <Button onClick={() => signOut()}>Keluar</Button>
      </div>
    )
  }

  if (!profile) return <Splash />
  if (admin && !profile.is_admin) return <Navigate to="/dashboard" replace />
  if (userOnly && profile.is_admin) return <Navigate to="/admin" replace />
  return <Outlet />
}
