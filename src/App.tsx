import { SignedIn, SignedOut, SignInButton, UserButton } from '@clerk/clerk-react'
import BoardLoader from './board/BoardLoader'

export default function App() {
  return (
    <>
      <SignedOut>
        <div className="login">
          <h1>Trello Board UESS</h1>
          <p>Tu tablero de tareas en un canvas infinito.</p>
          <SignInButton mode="modal">
            <button className="primary">Iniciar sesión</button>
          </SignInButton>
        </div>
      </SignedOut>
      <SignedIn>
        <header className="topbar">
          <strong>Trello Board UESS</strong>
          <UserButton />
        </header>
        <div className="canvas">
          <BoardLoader />
        </div>
      </SignedIn>
    </>
  )
}
