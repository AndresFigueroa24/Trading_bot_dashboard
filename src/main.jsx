import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Tema: oscuro por defecto. VITE_THEME=light en .env.local, o ?tema=claro / ?tema=oscuro en la URL.
const urlTheme = new URLSearchParams(location.search).get('tema')
const theme = urlTheme ? (urlTheme === 'oscuro' ? 'dark' : 'light') : (import.meta.env.VITE_THEME ?? 'dark')
document.documentElement.dataset.theme = theme

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
