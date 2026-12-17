import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth'
import { Logo } from './Brand'
import Icon from './Icons'
import { ModeToggle, ThemeDialog } from './ThemePicker'
import { Avatar } from './ui'

const MENU = [
  ['/dashboard', 'Dashboard', 'home', 'bg-brand-50 text-brand-600'],
  ['/transaksi', 'Transaksi', 'swap', 'bg-sky-50 text-sky-600'],
  ['/kalender', 'Kalender', 'calendar', 'bg-violet-50 text-violet-600'],
  ['/cicilan', 'Cicilan', 'card', 'bg-indigo-50 text-indigo-600'],
  ['/rutin', 'Rutin', 'repeat', 'bg-teal-50 text-teal-600'],
  ['/tabungan', 'Tabungan', 'target', 'bg-amber-50 text-amber-600'],
  ['/anggaran', 'Anggaran', 'gauge', 'bg-orange-50 text-orange-600'],
  ['/kategori', 'Kategori', 'tag', 'bg-pink-50 text-pink-600'],
  ['/laporan', 'Laporan', 'chart', 'bg-emerald-50 text-emerald-700'],
]

const ADMIN_MENU = [
  ['/admin', 'Ringkasan', 'home', 'bg-brand-50 text-brand-600'],
  ['/admin/user', 'Kelola User', 'users', 'bg-violet-50 text-violet-600'],
]

// Sidebar hanya dipasang di layar lebar; di HP diganti panel menu
function useDesktop() {
  const query = '(min-width: 768px)'
  const [desktop, setDesktop] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return desktop
}

// Ikon garis tiga yang berubah jadi silang
const Burger = ({ open }) => (
  <span aria-hidden="true" className="relative block h-4 w-5">
    {[0, 1, 2].map((i) => (
      <span
        key={i}
        className="absolute left-0 h-0.5 rounded-full bg-current transition-all duration-300"
        style={{
          top: open ? 7 : i * 7,
          width: i === 1 ? (open ? 0 : 14) : 20,
          opacity: open && i === 1 ? 0 : 1,
          transform: open && i !== 1 ? `rotate(${i === 0 ? 45 : -45}deg)` : 'none',
        }}
      />
    ))}
  </span>
)

export default function Layout() {
  const { profile, user, avatarUrl, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const [themeOpen, setThemeOpen] = useState(false)
  const { pathname } = useLocation()
  const desktop = useDesktop()
  useEffect(() => setOpen(false), [pathname])

  // Kunci gulir halaman dan tutup dengan Escape saat panel menu terbuka
  useEffect(() => {
    if (!open) return undefined
    document.body.style.overflow = 'hidden'
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const menu = profile.is_admin ? ADMIN_MENU : MENU
  const name = profile.name || 'Tanpa nama'
  const leave = () => {
    setOpen(false)
    signOut()
  }

  return (
    <div className="min-h-screen md:flex">
      <aside className={`sticky top-0 bg-hero text-white md:h-screen md:w-60 md:shrink-0 md:overflow-y-auto ${open ? 'z-[60]' : 'z-40'}`}>
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-5 md:pt-6 md:pb-5">
          <span className="flex items-center gap-2.5 font-display text-xl">
            <Logo />
            FinCycle
            {profile.is_admin && <span className="rounded-md bg-gold px-1.5 py-0.5 text-[11px] font-bold text-night">Admin</span>}
          </span>
          {!desktop && (
            <span className="flex items-center gap-2">
              <Link to="/profil" aria-label="Profil saya" className="rounded-full ring-2 ring-white/15">
                <Avatar name={profile.name || user.email} src={avatarUrl} className="h-9 w-9 bg-gold! text-xs text-night!" />
              </Link>
              <button type="button" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-white/10 transition hover:bg-white/15 active:scale-95" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
                <Burger open={open} />
              </button>
            </span>
          )}
        </div>

        {desktop && (
          <nav className="space-y-1 px-3 pb-4">
            {[...menu, ['/profil', 'Profil', 'user']].map(([to, label, icon]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/admin'}
                className={({ isActive }) => `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors before:absolute before:top-2.5 before:bottom-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-gold before:transition-transform before:duration-200 ${isActive ? 'bg-white/10 font-bold text-white before:scale-y-100' : 'text-white/70 before:scale-y-0 hover:bg-white/5 hover:text-white'}`}
              >
                <Icon name={icon} />
                {label}
              </NavLink>
            ))}
            <NavLink to="/profil" className="mt-4 flex items-center gap-3 rounded-xl border border-white/10 p-2.5 transition-colors hover:bg-white/5">
              <Avatar name={profile.name || user.email} src={avatarUrl} className="h-9 w-9 bg-gold! text-xs text-night!" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{name}</span>
                <span className="block truncate text-xs text-white/60">{user.email}</span>
              </span>
            </NavLink>
            <button type="button" onClick={() => setThemeOpen(true)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white">
              <Icon name="palette" />
              Tampilan
            </button>
            <button type="button" onClick={leave} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white">
              <Icon name="logout" />
              Keluar
            </button>
          </nav>
        )}

        {/* Panel menu HP */}
        {!desktop && open && (
          <div className="fixed inset-0 z-50">
            <button type="button" aria-label="Tutup menu" className="fade-in absolute inset-0 h-full w-full cursor-default bg-black/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <nav aria-label="Menu utama" className="slide-in absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col overflow-y-auto rounded-l-[2rem] bg-paper text-slate-800 shadow-2xl">
              <div className="relative overflow-hidden rounded-bl-[2rem] bg-hero p-5 pb-6 text-white">
                <div aria-hidden="true" className="glow absolute -top-16 -right-16 h-48 w-48 rounded-full bg-brand-500/40 blur-3xl" />
                <div className="relative flex items-start justify-between">
                  <Avatar name={profile.name || user.email} src={avatarUrl} className="h-16 w-16 bg-gold! text-xl text-night! ring-4 ring-white/10" />
                  <span className="flex gap-2">
                    <ModeToggle className="bg-white/10 hover:bg-white/15" />
                    <button type="button" aria-label="Tutup" onClick={() => setOpen(false)} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-white/10 hover:bg-white/15">
                      <Burger open />
                    </button>
                  </span>
                </div>
                <p className="relative mt-3 truncate text-lg font-extrabold">{name}</p>
                <p className="relative truncate text-sm text-white/60">{user.email}</p>
              </div>

              <p className="px-5 pt-5 pb-2 text-sm font-semibold text-slate-500">Menu</p>
              <div className="stagger grid grid-cols-3 gap-2.5 px-4">
                {menu.map(([to, label, icon, tint]) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/admin'}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) => `flex flex-col items-center gap-2 rounded-2xl border p-3 text-center text-xs font-semibold transition active:scale-95 ${isActive ? 'border-brand-200 bg-surface text-ink shadow-md shadow-brand-600/10' : 'border-transparent bg-surface/70 text-slate-600 hover:bg-surface'}`}
                  >
                    {({ isActive }) => (
                      <>
                        <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${isActive ? 'bg-brand-600 text-white' : tint}`}>
                          <Icon name={icon} />
                        </span>
                        {label}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>

              <div className="mt-auto space-y-2 p-4 pt-6">
                <button type="button" onClick={() => { setOpen(false); setThemeOpen(true) }} className="flex w-full cursor-pointer items-center gap-3 rounded-2xl bg-surface p-3.5 text-left text-sm font-semibold text-ink">
                  <Icon name="palette" className="h-5 w-5 text-brand-600" />
                  Tampilan
                  <Icon name="chevronRight" className="ml-auto h-4 w-4 text-slate-400" />
                </button>
                <NavLink to="/profil" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-2xl bg-surface p-3.5 text-sm font-semibold text-ink">
                  <Icon name="user" className="h-5 w-5 text-brand-600" />
                  Profil
                  <Icon name="chevronRight" className="ml-auto h-4 w-4 text-slate-400" />
                </NavLink>
                <button type="button" onClick={leave} className="flex w-full cursor-pointer items-center gap-3 rounded-2xl bg-rose-50 p-3.5 text-left text-sm font-semibold text-rose-700">
                  <Icon name="logout" className="h-5 w-5" />
                  Keluar
                </button>
              </div>
            </nav>
          </div>
        )}
      </aside>
      {!profile.is_admin && !open && (
        <nav aria-label="Menu cepat" className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-2xl bg-hero/90 px-2 py-1.5 text-white shadow-xl shadow-black/30 backdrop-blur md:hidden">
          {[['/dashboard', 'Beranda', 'home'], ['/transaksi', 'Transaksi', 'swap']].map(([to, label, icon]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex w-16 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] transition-colors ${isActive ? 'text-gold' : 'text-white/70'}`}>
              <Icon name={icon} />{label}
            </NavLink>
          ))}
          <Link to="/transaksi?tambah=1" aria-label="Tambah transaksi" className="-mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-gold text-night shadow-lg shadow-gold/30 transition active:scale-95">
            <Icon name="plus" className="h-7 w-7" />
          </Link>
          {[['/tabungan', 'Tabungan', 'target'], ['/laporan', 'Laporan', 'chart']].map(([to, label, icon]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex w-16 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] transition-colors ${isActive ? 'text-gold' : 'text-white/70'}`}>
              <Icon name={icon} />{label}
            </NavLink>
          ))}
        </nav>
      )}
      {themeOpen && <ThemeDialog onClose={() => setThemeOpen(false)} />}
      <main className={`min-w-0 flex-1 p-4 md:p-8 ${profile.is_admin ? '' : 'pb-28 md:pb-8'}`}>
        <div key={pathname} className="page-in mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
