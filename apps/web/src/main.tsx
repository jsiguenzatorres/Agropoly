import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createBrowserRouter } from 'react-router-dom'
import { initSentry } from './lib/sentry'
import './lib/speech'   // initialize __speech debug global
import { InstallPromptBanner } from './components/ui/InstallPromptBanner'
import './fonts'
import './index.css'

initSentry()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      retry: 1,
    },
  },
})

const router = createBrowserRouter([
  {
    path: '/',
    lazy: () => import('./routes/splash'),
  },
  {
    path: '/game',
    lazy: () => import('./routes/game'),
  },
  {
    path: '/lobby',
    lazy: () => import('./routes/lobby'),
  },
  {
    path: '/room/:roomId',
    lazy: () => import('./routes/room'),
  },
  {
    path: '/dashboard',
    lazy: () => import('./routes/dashboard'),
  },
  {
    path: '/leaderboard',
    lazy: () => import('./routes/leaderboard'),
  },
  {
    path: '/reto',
    lazy: () => import('./routes/reto'),
  },
  {
    path: '/achievements',
    lazy: () => import('./routes/achievements'),
  },
  {
    path: '/aprende',
    lazy: () => import('./routes/aprende'),
  },
  {
    path: '/feria',
    lazy: () => import('./routes/feria'),
  },
  {
    path: '/facilitador',
    lazy: () => import('./routes/facilitador'),
  },
  {
    path: '/historias',
    lazy: () => import('./routes/historias'),
  },
  {
    path: '/admin/historias',
    lazy: () => import('./routes/admin-historias'),
  },
])

function InstallBanner() {
  const [path, setPath] = useState(router.state.location.pathname)
  useEffect(() => router.subscribe(state => setPath(state.location.pathname)), [])
  return <InstallPromptBanner pathname={path} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <InstallBanner />
    </QueryClientProvider>
  </StrictMode>,
)
