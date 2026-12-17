import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth'
import { CycleRing, HeroSeal, Logo, Stamp } from '../components/Brand'
import Icon from '../components/Icons'
import { ModeToggle } from '../components/ThemePicker'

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
    <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 p-4">
      <Link to="/" className="flex items-center gap-2 font-display text-xl text-ink">
        <Logo />
        FinCycle
      </Link>
      <nav className="flex items-center gap-3 text-sm font-semibold sm:gap-5">
        <ModeToggle className="text-slate-600 hover:bg-slate-100" />
        <Link to="/tentang" className="hover:text-brand-600">Tentang Kami</Link>
        {session ? (
          <Link to="/dashboard" className="rounded-[10px] bg-brand-600 px-4 py-2 text-white transition hover:bg-brand-700">Dashboard</Link>
        ) : (
          <>
            <Link to="/login" className="hover:text-brand-600">Masuk</Link>
            <Link to="/register" className="rounded-[10px] bg-brand-600 px-4 py-2 text-white transition hover:bg-brand-700">Daftar</Link>
          </>
        )}
      </nav>
    </header>
  )
}

function Tile({ title, text, icon, dark, className = '', children }) {
  return (
    <div className={`reveal tile-link flex flex-col rounded-3xl border p-5 ${dark ? 'border-transparent' : 'border-slate-200/80 bg-paper'} ${className}`}>
      {icon && (
        <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-600">
          <Icon name={icon} />
        </span>
      )}
      <h3 className={`font-bold ${dark ? '' : 'text-ink'}`}>{title}</h3>
      <p className={`mt-1 text-sm ${dark ? 'text-white/70' : 'text-slate-600'}`}>{text}</p>
      {children}
    </div>
  )
}

// Tampilkan elemen .reveal saat masuk layar atau sudah terlewat (digulir cepat)
function useReveal() {
  const ref = useRef(null)
  useEffect(() => {
    const items = [...ref.current.querySelectorAll('.reveal')]
    items.forEach((el, i) => {
      if (!el.style.transitionDelay) el.style.transitionDelay = `${(i % 4) * 0.07}s`
    })
    let frame = 0
    const check = () => {
      frame = 0
      const limit = window.innerHeight * 0.9
      for (const el of items) {
        if (!el.classList.contains('shown') && el.getBoundingClientRect().top < limit) el.classList.add('shown')
      }
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(check) }
    check()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
  return ref
}

export default function Landing() {
  const bento = useReveal()
  return (
    <>
      <PublicHeader />
      <section className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-10 md:grid-cols-2 md:py-16">
        <div className="page-in">
          <Stamp char="金" label="uang" className="mb-6 h-16 w-16 text-[2.8rem]" />
          <h1 className="font-display text-[2.6rem] leading-[1.08] text-ink md:text-6xl">Kelola keuangan pribadi dengan rapi</h1>
          <p className="mt-5 max-w-md text-lg text-slate-600">
            Gaji masuk, tagihan keluar, lalu berulang bulan depan. Catat semuanya dan lihat berapa yang benar-benar masih bisa dipakai.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link to="/register" className="rounded-xl bg-brand-600 px-6 py-3 font-bold text-white transition hover:bg-brand-700 active:scale-[0.97]">
              Mulai sekarang
            </Link>
            <Link to="/login" className="font-semibold text-brand-600 hover:underline">Sudah punya akun</Link>
          </div>
        </div>
        <figure className="pop-in relative">
          <div aria-hidden="true" className="speed-lines pointer-events-none absolute -inset-24" />
          <div className="relative flex flex-col items-center gap-5 overflow-hidden rounded-3xl bg-hero p-8 text-white aura">
            <div aria-hidden="true" className="glow pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-brand-500/40 blur-3xl" />
            <HeroSeal className="top-1/2 left-1/2 -translate-x-1/2 -translate-y-[62%] opacity-[0.22]!" />
            <CycleRing progress={17 / 31} size={200} stroke={16}>
              <span className="text-xs text-white/70">Aman dibelanjakan</span>
              <span className="mt-1 text-2xl font-extrabold">Rp 1.850.000</span>
              <span className="mt-1 text-xs text-white/70">hari ke-17 dari 31</span>
            </CycleRing>
            <div className="relative grid w-full grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-white/10 p-3"><p className="text-white/70">Cicilan HP</p><p className="font-bold">Lunas 4 dari 6</p></div>
              <div className="rounded-xl bg-white/10 p-3"><p className="text-white/70">Tabungan laptop</p><p className="font-bold">62% terkumpul</p></div>
            </div>
          </div>
          <figcaption className="mt-2 text-center text-xs text-slate-500">Contoh tampilan dengan angka karangan</figcaption>
        </figure>
      </section>
      <section className="border-t border-slate-200 bg-surface">
        <div ref={bento} className="mx-auto max-w-5xl px-4 py-14">
          <h2 className="reveal max-w-md font-display text-3xl leading-tight text-ink md:text-4xl">Semua yang biasa bikin bingung di akhir bulan</h2>
          <div className="mt-8 grid auto-rows-[minmax(150px,auto)] grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            <Tile className="col-span-2 row-span-2 bg-hero text-white" title="Transaksi & kategori" text="Catat sekali, cari dan saring kapan saja." dark>
              <ul className="mt-5 space-y-2">
                {[['Gaji', '+Rp 4.500.000', 'text-emerald-300'], ['Kos', '-Rp 900.000', ''], ['Makan siang', '-Rp 35.000', ''], ['Freelance', '+Rp 750.000', 'text-emerald-300']].map(([n, v, c], i) => (
                  <li key={n} className="reveal flex items-center justify-between rounded-xl bg-white/[0.07] px-3 py-2.5 text-sm" style={{ transitionDelay: `${0.15 + i * 0.08}s` }}>
                    {n}<span className={`font-bold ${c}`}>{v}</span>
                  </li>
                ))}
              </ul>
            </Tile>
            <Tile className="col-span-2" title="Cicilan" text="Sisa dan jatuh tempo berikutnya, tanpa hitung manual.">
              <div className="mt-4 flex items-center gap-3">
                <CycleRing progress={4 / 6} size={56} stroke={6} track="var(--track)" color="var(--color-brand-600)">
                  <span className="text-xs font-bold text-ink">4/6</span>
                </CycleRing>
                <span className="text-sm text-slate-600">HP baru · sisa Rp 800.000</span>
              </div>
            </Tile>
            <Tile title="Anggaran" text="Peringatan saat hampir habis.">
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="reveal-bar h-full w-[84%] rounded-full bg-amber-500" /></div>
            </Tile>
            <Tile title="Rutin" text="Gaji, kos, langganan diingatkan tiap bulan." icon="repeat" />
            <Tile className="col-span-2 bg-brand-600 text-white" title="Aman dibelanjakan" text="Saldo dikurangi tagihan bulan ini, dibagi sisa hari." dark>
              <p className="mt-3 text-3xl font-extrabold">Rp 163.333 <span className="text-base font-semibold text-white/70">/ hari</span></p>
            </Tile>
            <Tile title="Tabungan" text="Target dengan gambar dan perkiraan selesai." icon="target" />
            <Tile title="Laporan" text="Unduh PDF atau Excel." icon="chart" />
            <Tile className="col-span-2" title="Bisa di-install di HP" text="Pasang di layar utama seperti aplikasi biasa." icon="phone" />
            <Tile className="col-span-2" title="Kalender" text="Lihat transaksi per tanggal dalam sebulan." icon="calendar" />
          </div>
        </div>
      </section>
    </>
  )
}
