import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './fonts.js'
import './themes/index.js'
import { aplicarTemaGuardado } from './themes/useTheme.js'
import './App.css'
import './styles/base.css'

aplicarTemaGuardado()

createRoot(document.getElementById('root')).render(<App />)

// El service worker solo se registra en la versión compilada
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
}
