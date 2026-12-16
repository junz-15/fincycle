import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../auth'
import { Alert, Button, Loading } from './ui'

export default function Protected({ admin = false, userOnly = false }) {
  const { session, profile, profileError, signOut } = useAuth()

  if (session === undefined) return <Loading />
  if (!session) return <Navigate to="/login" replace />

  if (profileError || (profile && !profile.is_active)) {
    return (
      <div className="mx-auto mt-20 max-w-md p-4 text-center">
        <Alert>{profileError || 'Akun kamu dinonaktifkan. Hubungi admin.'}</Alert>
        <Button onClick={signOut}>Keluar</Button>
      </div>
    )
  }

  if (!profile) return <Loading />
  if (admin && !profile.is_admin) return <Navigate to="/dashboard" replace />
  if (userOnly && profile.is_admin) return <Navigate to="/admin" replace />
  return <Outlet />
}
