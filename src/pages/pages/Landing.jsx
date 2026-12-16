import { Link } from 'react-router'
import { useAuth } from '../auth'

export const FEATURES = [
  ['Transaksi & Kategori', 'Catat pemasukan dan pengeluaran, lalu cari dan saring dengan mudah.'],
  ['Dashboard & Kalender', 'Lihat saldo, grafik bulan ini, dan transaksi per tanggal.'],
  ['Cicilan', 'Pantau sisa cicilan dan jatuh tempo berikutnya.'],
  ['Tabungan', 'Buat target tabungan dengan gambar dan perkiraan waktu selesai.'],
  ['Anggaran', 'Batasi pengeluaran per kategori dan dapatkan peringatan.'],
  ['Laporan', 'Ringkasan per periode, bisa diunduh sebagai PDF atau Excel.'],
  ['Transaksi Rutin', 'Gaji, kos, dan langganan bulanan diingatkan saat jatuh tempo.'],
  ['Aman Dibelanjakan', 'Lihat sisa uang setelah dikurangi tagihan bulan ini.'],
  ['Bisa Di-install', 'Pasang di layar utama HP seperti aplikasi biasa.'],
]

export const PublicHeader = () => {
  const { session } = useAuth()
  return (
    <header className="mx-auto flex max-w-5xl items-center justify-between p-4">
      <Link to="/" className="text-xl font-bold text-indigo-700">FinCycle</Link>
      <nav className="flex items-center gap-4 text-sm font-medium">
        <Link to="/tentang">Tentang Kami</Link>
        {session ? (
          <Link to="/dashboard" className="rounded-lg bg-indigo-600 px-4 py-2 text-white">Dashboard</Link>
        ) : (
          <>
            <Link to="/login">Masuk</Link>
            <Link to="/register" className="rounded-lg bg-indigo-600 px-4 py-2 text-white">Daftar</Link>
          </>
        )}
      </nav>
    </header>
  )
}

export default function Landing() {
  return (
    <>
      <PublicHeader />
      <section className="bg-gradient-to-br from-indigo-600 to-purple-700 px-4 py-20 text-center text-white">
        <h1 className="text-4xl font-bold">Kelola keuangan pribadi dengan rapi</h1>
        <p className="mx-auto mt-4 max-w-xl text-indigo-100">
          Catat pemasukan, pengeluaran, cicilan, dan tabungan dalam satu tempat.
        </p>
        <Link to="/register" className="mt-8 inline-block rounded-lg bg-white px-6 py-3 font-semibold text-indigo-700">
          Mulai sekarang
        </Link>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(([title, text]) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-2 text-sm text-slate-600">{text}</p>
          </div>
        ))}
      </section>
    </>
  )
}
