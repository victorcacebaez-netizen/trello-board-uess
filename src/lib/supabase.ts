import { useSession } from '@clerk/clerk-react'
import { createClient } from '@supabase/supabase-js'
import { useMemo } from 'react'

// Cliente de Supabase autenticado con el token de Clerk (integracion third-party auth).
export function useSupabase() {
  const { session } = useSession()
  return useMemo(
    () =>
      createClient(
        import.meta.env.VITE_SUPABASE_URL as string,
        import.meta.env.VITE_SUPABASE_ANON_KEY as string,
        { accessToken: async () => (await session?.getToken()) ?? null },
      ),
    [session],
  )
}
