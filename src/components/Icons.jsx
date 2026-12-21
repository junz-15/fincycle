// Ikon garis sederhana, tanpa library tambahan
const PATHS = {
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6',
  swap: 'M7 7h12m0 0l-3-3m3 3l-3 3M17 17H5m0 0l3-3m-3 3l3 3',
  calendar: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  repeat: 'M5 11V9a3 3 0 013-3h11m0 0l-3-3m3 3l-3 3M19 13v2a3 3 0 01-3 3H5m0 0l3 3m-3-3l3-3',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8zM12 12h.01',
  gauge: 'M4 18a8 8 0 1116 0M12 18l4-5M4 18h16',
  tag: 'M4 4h7l9 9-7 7-9-9zM8.5 8.5h.01',
  chart: 'M4 20h16M7 20v-7M12 20V5M17 20v-10',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM5 20a7 7 0 0114 0',
  users: 'M9 12a4 4 0 100-8 4 4 0 000 8zM2 20a7 7 0 0114 0M16 4.5a4 4 0 010 7.5M18 14a7 7 0 014 6',
  logout: 'M14 4H5v16h9M10 12h11m0 0l-4-4m4 4l-4 4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  wallet: 'M4 7h14v3h2v9H4zM4 7l11-3v3M16 14.5h.01',
  phone: 'M7 3h10v18H7zM11 18h2',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  check: 'M5 13l4 4L19 7',
  in: 'M12 5v14m0 0l-5-5m5 5l5-5',
  out: 'M12 19V5m0 0l-5 5m5-5l5 5',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  plus: 'M12 5v14M5 12h14',
  download: 'M12 4v11m0 0l-4-4m4 4l4-4M5 20h14',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  chevronLeft: 'M15 6l-6 6 6 6',
  chevronRight: 'M9 6l6 6-6 6',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  eyeOff: 'M4 4l16 16M10.6 6A9 9 0 0121.5 12a15 15 0 01-2.7 3.4M14.1 17.9A9 9 0 012.5 12 15 15 0 016.6 7.3M9.9 10a3 3 0 004.1 4.1',
  arrowRight: 'M5 12h14m0 0l-5-5m5 5l-5 5',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z',
  sparkle: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z',
  monitor: 'M7 3h10v18H7zM11 18h2',
  palette: 'M12 3a9 9 0 100 18c1 0 1.5-.7 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 2-1.5H17a4 4 0 004-4c0-4.7-4-8.5-9-8.5zM7.5 11h.01M10 7h.01M14.5 7h.01M17 10.5h.01',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6l1-7z',
  scan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M7 9h10M7 12h10M7 15h6',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z',
  image: 'M4 5h16v14H4zM4 15l5-5 4 4 2-2 5 5M15 9h.01',
}

export default function Icon({ name, className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  )
}
