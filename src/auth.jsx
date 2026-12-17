import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { loadAvatarUrl } from './lib/avatar'
import { supabase } from './lib/supabase'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = masih dicek
  // true kalau user sendiri yang menekan Keluar: diarahkan ke beranda, bukan halaman masuk
  const [leftOnPurpose, setLeftOnPurpose] = useState(false)
  const [state, setState] = useState({ id: null, profile: null, error: '' })

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      if (s) setLeftOnPurpose(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id

  const refreshProfile = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
    setState({
      id: userId,
      profile: data,
      error: error ? 'Profil tidak bisa dimuat. Pastikan schema.sql sudah dijalankan sebelum mendaftar.' : '',
    })
  }, [userId])

  useEffect(() => {
    refreshProfile()
  }, [refreshProfile])

  // Foto profil dimuat terpisah: kalau gagal, aplikasi tetap jalan dengan inisial
  const [avatar, setAvatar] = useState({ id: null, url: null })
  const refreshAvatar = useCallback(async () => {
    if (!userId) return
    const url = await loadAvatarUrl(userId).catch(() => null)
    setAvatar({ id: userId, url })
  }, [userId])

  useEffect(() => {
    refreshAvatar()
  }, [refreshAvatar])

  const value = {
    session,
    user: session?.user ?? null,
    profile: state.id === userId ? state.profile : null,
    profileError: state.id === userId ? state.error : '',
    refreshProfile,
    avatarUrl: avatar.id === userId ? avatar.url : null,
    refreshAvatar,
    leftOnPurpose,
    signOut: (options) => {
      setLeftOnPurpose(true)
      return supabase.auth.signOut(options)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
