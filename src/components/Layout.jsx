import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth'
import { Logo } from './Brand'
import Icon from './Icons'
import { Avatar } from './ui'

const MENU = [
  ['/dashboard', 'Dashboard', 'home'],
  ['/transaksi', 'Transaksi', 'swap'],
  ['/kalender', 'Kalender', 'calendar'],
  ['/cicilan', 'Cicilan', 'card'],
  ['/rutin', 'Rutin', 'repeat'],
  ['/tabungan', 'Tabungan', 'target'],
  ['/anggaran', 'Anggaran', 'gauge'],
  ['/kategori', 'Kategori', 'tag'],
  ['/laporan', 'Laporan', 'chart'],
]

const ADMIN_MENU = [
  ['/admin', 'Ringkasan', 'home'],
  ['/admin/user', 'Kelola User', 'users'],
]

export default function Layout() {
  const { profile, user, avatarUrl, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])

  const menu = [...(profile.is_admin ? ADMIN_MENU : MENU), ['/profil', 'Profil', 'user']]

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 z-40 bg-ink text-white md:h-screen md:w-60 md:shrink-0 md:overflow-y-auto">
        <div className="flex items-center justify-between p-4 md:px-5 md:pt-6 md:pb-5">
          <span className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
            <Logo />
            FinCycle
            {profile.is_admin && <span className="rounded-md bg-gold px-1.5 py-0.5 text-[11px] font-bold text-ink">Admin</span>}
          </span>
          <button type="button" className="cursor-pointer rounded-lg p-1.5 hover:bg-white/10 md:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            <Icon name={open ? 'close' : 'menu'} className="h-6 w-6" />
          </button>
        </div>
        <nav className={`${open ? 'page-in block max-h-[calc(100vh-4.5rem)] overflow-y-auto' : 'hidden'} space-y-1 px-3 pb-4 md:block md:max-h-none`}>
          {menu.map(([to, label, icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/admin'}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors before:absolute before:top-2.5 before:bottom-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-gold before:transition-transform before:duration-200 ${isActive ? 'bg-white/10 font-bold text-white before:scale-y-100' : 'text-white/70 before:scale-y-0 hover:bg-white/5 hover:text-white'}`}
            >
              <Icon name={icon} />
              {label}
            </NavLink>
          ))}
          <NavLink to="/profil" onClick={() => setOpen(false)} className="mt-4 flex items-center gap-3 rounded-xl border border-white/10 p-2.5 transition-colors hover:bg-white/5">
            <Avatar name={profile.name || user.email} src={avatarUrl} className="h-9 w-9 bg-gold! text-xs text-ink!" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{profile.name || 'Tanpa nama'}</span>
              <span className="block truncate text-xs text-white/60">{user.email}</span>
            </span>
          </NavLink>
          <button type="button" onClick={signOut} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white">
            <Icon name="logout" />
            Keluar
          </button>
        </nav>
      </aside>
      {!profile.is_admin && (
        <nav aria-label="Menu cepat" className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-2xl bg-ink/95 px-2 py-1.5 text-white shadow-xl shadow-ink/30 backdrop-blur md:hidden">
          {[['/dashboard', 'Beranda', 'home'], ['/transaksi', 'Transaksi', 'swap']].map(([to, label, icon]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex w-16 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] transition-colors ${isActive ? 'text-gold' : 'text-white/70'}`}>
              <Icon name={icon} />{label}
            </NavLink>
          ))}
          <Link to="/transaksi?tambah=1" aria-label="Tambah transaksi" className="-mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-gold text-ink shadow-lg shadow-gold/30 transition active:scale-95">
            <Icon name="plus" className="h-7 w-7" />
          </Link>
          {[['/tabungan', 'Tabungan', 'target'], ['/laporan', 'Laporan', 'chart']].map(([to, label, icon]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex w-16 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] transition-colors ${isActive ? 'text-gold' : 'text-white/70'}`}>
              <Icon name={icon} />{label}
            </NavLink>
          ))}
        </nav>
      )}
      <main className={`min-w-0 flex-1 p-4 md:p-8 ${profile.is_admin ? '' : 'pb-28 md:pb-8'}`}>
        <div key={pathname} className="page-in mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
