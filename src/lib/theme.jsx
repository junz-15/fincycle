import { createContext, useCallback, useContext, useEffect, useState } from 'react'

// Pilihan tampilan disimpan di perangkat ini (localStorage), bukan di akun
const KEY = 'fincycle-tampilan'
const DEFAULT = { mode: 'terang', accent: 'biru' }

export const MODES = [
  ['terang', 'Terang', 'sun'],
  ['gelap', 'Gelap', 'moon'],
  ['sistem', 'Ikuti HP', 'monitor'],
]

// [kode, nama, gradasi untuk contoh warna]
export const ACCENTS = [
  ['biru', 'Biru listrik', 'linear-gradient(135deg, #3b47f0, #5a35e8 55%, #8a2fd6)'],
  ['sakura', 'Sakura', 'linear-gradient(135deg, #e0336f, #c02a8f 55%, #7a2bd6)'],
  ['zamrud', 'Zamrud', 'linear-gradient(135deg, #0b8f6e, #0e7f8f 55%, #1e5fb8)'],
  ['jingga', 'Senja', 'linear-gradient(135deg, #f26b1d, #e0405a 55%, #a8318f)'],
  ['ungu', 'Ungu', 'linear-gradient(135deg, #7636e0, #a33bd1 55%, #d23a8f)'],
]

export function readPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    return {
      mode: MODES.some(([m]) => m === saved.mode) ? saved.mode : DEFAULT.mode,
      accent: ACCENTS.some(([a]) => a === saved.accent) ? saved.accent : DEFAULT.accent,
    }
  } catch {
    return DEFAULT
  }
}

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches

export function applyPrefs({ mode, accent }) {
  const dark = mode === 'gelap' || (mode === 'sistem' && systemDark())
  const html = document.documentElement
  html.dataset.mode = dark ? 'dark' : 'light'
  html.dataset.accent = accent
  // Warna bilah status browser di HP
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = getComputedStyle(html).getPropertyValue('--hero-a').trim() || '#3b47f0'
}

const ThemeContext = createContext(null)
export const useTheme = () => useContext(ThemeContext)

export function ThemeProvider({ children }) {
  const [prefs, setPrefs] = useState(readPrefs)

  useEffect(() => {
    applyPrefs(prefs)
    if (prefs.mode !== 'sistem') return undefined
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyPrefs(prefs)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [prefs])

  const update = useCallback((change) => {
    const html = document.documentElement
    html.classList.add('theme-switching')
    setTimeout(() => html.classList.remove('theme-switching'), 400)
    setPrefs((p) => {
      const next = { ...p, ...change }
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {
        // mode privat: pilihan tetap berlaku sampai halaman ditutup
      }
      return next
    })
  }, [])

  return <ThemeContext.Provider value={{ ...prefs, update }}>{children}</ThemeContext.Provider>
}
