import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AdminApp } from './admin/AdminApp.tsx'
import { NotFoundPage } from './components/layout/NotFoundPage.tsx'
import { SmoothScrollProvider } from './providers/SmoothScrollProvider.tsx'

const pathname = window.location.pathname
const isAdmin = pathname.startsWith('/admin')
const isHome = pathname === '/' || pathname === '/index.html'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdmin ? (
      <AdminApp />
    ) : isHome ? (
      <SmoothScrollProvider>
        <App />
      </SmoothScrollProvider>
    ) : (
      <NotFoundPage />
    )}
  </StrictMode>,
)
