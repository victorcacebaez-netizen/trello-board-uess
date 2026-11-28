import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/react'
import './index.css'
import App from './App.tsx'
import Board from './board/Board.tsx'
import type { Persist } from './board/Board.tsx'

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined
// Modo demo: sin login ni base de datos (se activa con ?demo o si faltan las claves de Clerk).
const demo = new URLSearchParams(location.search).has('demo') || !publishableKey

// En demo el tablero se guarda en el navegador (localStorage) con la misma ruta de código que Supabase.
const LS_KEY = 'trello-board-uess-demo'
const demoPersist: Persist | undefined = demo
  ? {
      initial: (() => {
        try { return JSON.parse(localStorage.getItem(LS_KEY) ?? 'null') } catch { return null }
      })(),
      save: async (doc) => { localStorage.setItem(LS_KEY, JSON.stringify(doc)) },
    }
  : undefined

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {demo ? (
      <>
        <header className="topbar">
          <strong>Trello Board UESS</strong>
          <span className="demo-badge">Modo demo · se guarda solo en este navegador</span>
        </header>
        <div className="canvas"><Board persist={demoPersist} /></div>
      </>
    ) : (
      <ClerkProvider publishableKey={publishableKey} afterSignOutUrl="/">
        <App />
      </ClerkProvider>
    )}
  </StrictMode>,
)
