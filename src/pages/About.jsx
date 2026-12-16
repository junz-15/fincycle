import { FEATURES, PublicHeader } from './Landing'

const TEAM = [
  ['Muhammad Fazli Adrianto', 'Ketua Tim / Project Manager'],
  ['Adiesty Widya Farahdina', 'Web Developer'],
  ['Nur Rahma Amalia', 'Dokumen & Paper'],
  ['Sandy Aditya Irawan', 'Pemodelan Sistem'],
  ['Adhi Dharsana Ghorinta', 'Riset'],
  ['Syahbil Afriza Baharaji', 'Analisis'],
  ['Muhammad Rizki Muzhaffar', 'Testing'],
  ['Muhammad Ihsan Syarif', 'Testing'],
  ['Ahmad Gibran Al-Ayubbi Maulana', 'UI/UX Designer'],
  ['Clarence Sinulingga', 'UI/UX Designer'],
]

export default function About() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-5xl space-y-8 p-4 pb-16">
        <section>
          <h1 className="text-3xl font-bold">Tentang FinCycle</h1>
          <p className="mt-3 text-slate-600">
            FinCycle adalah aplikasi web untuk membantu kamu mencatat transaksi, memantau cicilan dan
            tabungan, serta mengendalikan pengeluaran lewat anggaran bulanan.
          </p>
        </section>
        <section>
          <h2 className="mb-3 text-xl font-semibold">Fitur</h2>
          <ul className="list-disc space-y-1 pl-5 text-slate-600">
            {FEATURES.map(([title, text]) => (
              <li key={title}><strong>{title}:</strong> {text}</li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="mb-3 text-xl font-semibold">Tim Kelompok 26</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TEAM.map(([name, role]) => (
              <div key={name} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="font-medium">{name}</p>
                <p className="text-sm text-slate-500">{role}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </>
  )
}
