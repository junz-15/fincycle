// Tanda FinCycle: dua busur yang membentuk siklus
export function Logo({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={`shrink-0 ${className}`} fill="none" strokeWidth="4" strokeLinecap="round">
      <path d="M6 19.5A10.5 10.5 0 0122.8 7.7" stroke="currentColor" />
      <path d="M26 12.5A10.5 10.5 0 019.2 24.3" stroke="var(--color-gold)" />
    </svg>
  )
}

// Logo yang berputar, dipakai sebagai animasi loading
export function LogoLoader({ size = 48, label = 'Memuat...', className = '' }) {
  return (
    <div role="status" className={`flex flex-col items-center gap-3 ${className}`}>
      <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className="logo-spin" fill="none" strokeWidth="4" strokeLinecap="round">
        <path d="M6 19.5A10.5 10.5 0 0122.8 7.7" stroke="var(--color-brand-600)" pathLength="100" />
        <path d="M26 12.5A10.5 10.5 0 019.2 24.3" stroke="var(--color-gold)" pathLength="100" />
      </svg>
      {label && <span className="text-sm font-medium text-slate-500">{label}</span>}
    </div>
  )
}

// Layar penuh saat aplikasi pertama dibuka
export function Splash() {
  return (
    <div className="fade-in fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-paper">
      <LogoLoader size={72} label="" />
      <p className="text-2xl font-extrabold tracking-tight text-ink">FinCycle</p>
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
