import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import { AuthProvider } from './auth'
import { isConfigured } from './lib/supabase'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isConfigured ? (
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    ) : (
      <p style={{ padding: 24 }}>
        Supabase belum dikonfigurasi. Buat file <code>.env.local</code> dari <code>.env.example</code>,
        isi nilainya, lalu jalankan ulang <code>npm run dev</code>.
      </p>
    )}
  </StrictMode>,
)

// Hanya di hasil build, supaya tidak mengganggu npm run dev
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))
}
