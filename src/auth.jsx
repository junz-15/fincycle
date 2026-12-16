import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = masih dicek
  const [state, setState] = useState({ id: null, profile: null, error: '' })

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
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

  const value = {
    session,
    user: session?.user ?? null,
    profile: state.id === userId ? state.profile : null,
    profileError: state.id === userId ? state.error : '',
    refreshProfile,
    signOut: () => supabase.auth.signOut(),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
