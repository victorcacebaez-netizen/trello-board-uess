import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import './index.css'
import App from './App.tsx'
import Board from './board/Board.tsx'

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined
// Modo demo: sin login ni base de datos (se activa con ?demo o si faltan las claves de Clerk).
const demo = new URLSearchParams(location.search).has('demo') || !publishableKey

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {demo ? (
      <>
        <header className="topbar">
          <strong>Trello Board UESS</strong>
          <span className="demo-badge">Modo demo · sin login ni guardado</span>
        </header>
        <div className="canvas"><Board /></div>
      </>
    ) : (
      <ClerkProvider publishableKey={publishableKey} afterSignOutUrl="/">
        <App />
      </ClerkProvider>
    )}
  </StrictMode>,
)
