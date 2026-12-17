// Tanda FinCycle: dua busur yang membentuk siklus
export function Logo({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`shrink-0 ${className}`} fill="none" strokeWidth="4" strokeLinecap="round">
      <path d="M6 19.5A10.5 10.5 0 0122.8 7.7" stroke="currentColor" />
      <path d="M26 12.5A10.5 10.5 0 019.2 24.3" stroke="var(--color-gold)" />
    </svg>
  )
}

// Lingkaran segel orisinal: cincin luar dan dalam berputar berlawanan arah
export function SealRing({ size = 240, fast = false, className = '', children }) {
  const marks = Array.from({ length: 12 }, (_, i) => i * 30)
  return (
    <div aria-hidden={children ? undefined : 'true'} className={`shrink-0 ${className.includes('absolute') ? '' : 'relative'} ${fast ? 'seal-fast' : ''} ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" fill="none" stroke="currentColor" aria-hidden="true">
        <g className="seal-cw">
          <circle cx="100" cy="100" r="97" strokeWidth="1" opacity="0.55" />
          <circle cx="100" cy="100" r="89" strokeWidth="7" strokeDasharray="1.2 6" opacity="0.6" />
          <circle cx="100" cy="100" r="82" strokeWidth="0.8" opacity="0.45" />
        </g>
        <g className="seal-ccw">
          <circle cx="100" cy="100" r="74" strokeWidth="1.4" />
          {marks.map((deg) => (
            <rect key={deg} x="97" y="21" width="6" height="10" rx="1" strokeWidth="1.2" transform={`rotate(${deg} 100 100)`} />
          ))}
          <rect x="52" y="52" width="96" height="96" strokeWidth="1" opacity="0.55" />
          <rect x="52" y="52" width="96" height="96" strokeWidth="1" opacity="0.55" transform="rotate(45 100 100)" />
        </g>
        <circle cx="100" cy="100" r="58" strokeWidth="0.8" opacity="0.4" />
      </svg>
      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  )
}

// Hiasan segel samar di sudut panel utama
export const HeroSeal = ({ className = '-top-20 -right-20' }) => (
  <SealRing size={280} className={`pointer-events-none absolute text-brand-300 opacity-[0.16] ${className}`} />
)

// Cap stempel berhuruf kanji, seperti hanko
export const Stamp = ({ char, label, className = 'h-12 w-12 text-[2.1rem]' }) => (
  <span
    title={label}
    aria-hidden="true"
    className={`stamp-in inline-flex shrink-0 -rotate-6 items-center justify-center rounded-xl border-[2.5px] border-rose-500 bg-rose-500/10 pt-0.5 font-display leading-none text-rose-500 shadow-[0_0_24px_-6px_rgb(255_79_113/0.7)] ${className}`}
  >
    {char}
  </span>
)

// Logo di dalam segel yang berputar cepat, dipakai sebagai animasi loading
export function LogoLoader({ size = 48, label = 'Memuat...', className = '' }) {
  return (
    <div role="status" className={`flex flex-col items-center gap-3 ${className}`}>
      <SealRing size={size * 1.9} fast className="text-brand-300">
        <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className="logo-spin" fill="none" strokeWidth="4" strokeLinecap="round">
          <path d="M6 19.5A10.5 10.5 0 0122.8 7.7" stroke="var(--color-brand-500)" pathLength="100" />
          <path d="M26 12.5A10.5 10.5 0 019.2 24.3" stroke="var(--color-gold)" pathLength="100" />
        </svg>
      </SealRing>
      {label && <span className="text-sm font-medium text-slate-500">{label}</span>}
    </div>
  )
}

// Layar penuh saat aplikasi pertama dibuka
export function Splash() {
  return (
    <div className="fade-in fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-paper">
      <LogoLoader size={60} label="" />
      <p className="font-display text-3xl text-ink">FinCycle</p>
    </div>
  )
}

// Cincin siklus bulan: bagian terisi = waktu yang sudah lewat
export function CycleRing({ progress, size = 150, stroke = 12, children, track = 'rgba(255,255,255,0.14)', color = 'var(--color-gold)' }) {
  const radius = (size - stroke) / 2
  const length = 2 * Math.PI * radius
  const offset = length * (1 - Math.min(1, Math.max(0, progress)))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          className="ring-draw"
          style={{ strokeDasharray: length, strokeDashoffset: offset, '--length': length }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}
