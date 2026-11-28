import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import './index.css'
import App from './App.tsx'

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {publishableKey ? (
      <ClerkProvider publishableKey={publishableKey} afterSignOutUrl="/">
        <App />
      </ClerkProvider>
    ) : (
      <div className="setup-msg">
        Falta <code>VITE_CLERK_PUBLISHABLE_KEY</code>. Copia <code>.env.example</code> a{' '}
        <code>.env.local</code> y completa las claves.
      </div>
    )}
  </StrictMode>,
)
