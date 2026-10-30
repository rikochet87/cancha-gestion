import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import './lib/install'
import { AuthProvider, useAuth } from './lib/auth'
import { ToastProvider } from './components/ui'
import Layout from './components/Layout'
import Login from './pages/Login'
import Inicio from './pages/Inicio'
import Turnos from './pages/Turnos'
import Buffet from './pages/Buffet'
import Stock from './pages/Stock'
import Caja from './pages/Caja'
import Config from './pages/Config'

registerSW({ immediate: true })

function App() {
  const { listo, email } = useAuth()
  if (!listo) return <div className="min-h-dvh grid place-items-center text-slate-500">Cargando…</div>
  if (!email) return <Login />
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="turnos" element={<Turnos />} />
        <Route path="buffet" element={<Buffet />} />
        <Route path="stock" element={<Stock />} />
        <Route path="caja" element={<Caja />} />
        <Route path="config" element={<Config />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
