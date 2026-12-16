import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth'

const MENU = [
  ['/dashboard', 'Dashboard'],
  ['/transaksi', 'Transaksi'],
  ['/kalender', 'Kalender'],
  ['/cicilan', 'Cicilan'],
  ['/rutin', 'Rutin'],
  ['/tabungan', 'Tabungan'],
  ['/anggaran', 'Anggaran'],
  ['/kategori', 'Kategori'],
  ['/laporan', 'Laporan'],
]

const ADMIN_MENU = [
  ['/admin', 'Ringkasan'],
  ['/admin/user', 'Kelola User'],
]

export default function Layout() {
  const { profile, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])

  const menu = [...(profile.is_admin ? ADMIN_MENU : MENU), ['/profil', 'Profil']]

  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-gradient-to-b from-indigo-600 to-purple-700 text-white md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:overflow-y-auto">
        <div className="flex items-center justify-between p-4">
          <span className="text-xl font-bold">FinCycle{profile.is_admin && <span className="ml-2 text-xs font-normal opacity-80">Admin</span>}</span>
          <button type="button" className="cursor-pointer text-2xl md:hidden" aria-label="Menu" onClick={() => setOpen(!open)}>☰</button>
        </div>
        <nav className={`${open ? 'block' : 'hidden'} space-y-1 px-3 pb-4 md:block`}>
          {menu.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/admin'}
              className={({ isActive }) => `block rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-white/20 font-semibold' : 'hover:bg-white/10'}`}
            >
              {label}
            </NavLink>
          ))}
          <button type="button" onClick={signOut} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10">
            Keluar
          </button>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
