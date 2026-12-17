import { ACCENTS, MODES, useTheme } from '../lib/theme'
import Icon from './Icons'
import { Modal } from './ui'

// Isi pengaturan tampilan: mode dan warna aksen. Berlaku langsung saat dipilih.
export function ThemePicker() {
  const { mode, accent, update } = useTheme()
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-semibold text-slate-600">Mode</p>
        <div role="radiogroup" aria-label="Mode" className="grid grid-cols-3 gap-2">
          {MODES.map(([value, label, icon]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              onClick={() => update({ mode: value })}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 p-3 text-sm font-semibold transition active:scale-95 ${mode === value ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
            >
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${value === 'gelap' ? 'bg-[#14121f] text-[#f1efff]' : value === 'terang' ? 'bg-white text-[#15132b] ring-1 ring-slate-200' : 'bg-linear-to-br from-white to-[#14121f] text-brand-600 ring-1 ring-slate-200'}`}>
                <Icon name={icon} />
              </span>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-slate-600">Warna</p>
        <div role="radiogroup" aria-label="Warna" className="grid grid-cols-5 gap-2">
          {ACCENTS.map(([value, label, gradient]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={accent === value}
              aria-label={label}
              onClick={() => update({ accent: value })}
              className="group flex cursor-pointer flex-col items-center gap-1.5 text-[11px] font-semibold text-slate-600"
            >
              <span
                className={`relative flex h-12 w-12 items-center justify-center rounded-full transition group-active:scale-90 ${accent === value ? 'ring-4 ring-brand-200 ring-offset-2 ring-offset-surface' : 'group-hover:scale-105'}`}
                style={{ background: gradient }}
              >
                {accent === value && <Icon name="check" className="pop-in h-5 w-5 text-white" />}
              </span>
              <span className="text-center leading-tight">{label}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-500">Pilihan ini tersimpan di perangkat ini saja.</p>
    </div>
  )
}

export const ThemeDialog = ({ onClose }) => (
  <Modal title="Tampilan" onClose={onClose}>
    <ThemePicker />
  </Modal>
)

// Tombol cepat ganti terang/gelap
export function ModeToggle({ className = '' }) {
  const { mode, update } = useTheme()
  const dark = mode === 'gelap' || (mode === 'sistem' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  return (
    <button
      type="button"
      aria-label={dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
      onClick={() => update({ mode: dark ? 'terang' : 'gelap' })}
      className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl transition active:scale-90 ${className}`}
    >
      <Icon name={dark ? 'sun' : 'moon'} className="h-5 w-5" />
    </button>
  )
}
