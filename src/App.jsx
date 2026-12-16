import { Route, Routes } from 'react-router'
import Layout from './components/Layout'
import Protected from './components/Protected'
import About from './pages/About'
import Admin from './pages/Admin'
import AdminUsers from './pages/AdminUsers'
import { ForgotPassword, Login, Register, ResetPassword } from './pages/AuthPages'
import Budgets from './pages/Budgets'
import CalendarPage from './pages/CalendarPage'
import Categories from './pages/Categories'
import Dashboard from './pages/Dashboard'
import Installments from './pages/Installments'
import Landing from './pages/Landing'
import Profile from './pages/Profile'
import Recurring from './pages/Recurring'
import Reports from './pages/Reports'
import SavingDetail from './pages/SavingDetail'
import Savings from './pages/Savings'
import Transactions from './pages/Transactions'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/tentang" element={<About />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/lupa-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<Protected />}>
        <Route element={<Layout />}>
          <Route element={<Protected userOnly />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/transaksi" element={<Transactions />} />
            <Route path="/kalender" element={<CalendarPage />} />
            <Route path="/cicilan" element={<Installments />} />
            <Route path="/rutin" element={<Recurring />} />
            <Route path="/tabungan" element={<Savings />} />
            <Route path="/tabungan/:id" element={<SavingDetail />} />
            <Route path="/anggaran" element={<Budgets />} />
            <Route path="/kategori" element={<Categories />} />
            <Route path="/laporan" element={<Reports />} />
          </Route>
          <Route element={<Protected admin />}>
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/user" element={<AdminUsers />} />
          </Route>
          <Route path="/profil" element={<Profile />} />
        </Route>
      </Route>

      <Route path="*" element={<p className="p-8 text-center">Halaman tidak ditemukan. <a className="text-indigo-600 underline" href="/">Ke beranda</a></p>} />
    </Routes>
  )
}
