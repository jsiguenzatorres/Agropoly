// El mismo servidor entrega la web compilada: una sola dirección y un solo puerto, tanto en la red
// interna (sin salida a internet) como detrás de Nginx en la versión pública.

import type { Hono, MiddlewareHandler } from 'hono'
import { serveStatic } from '@hono/node-server/serve-static'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

/** Los archivos de /assets llevan huella en el nombre; el resto se revisa en cada visita. */
const cacheHeaders: MiddlewareHandler = async (c, next) => {
  await next()
  const { path } = c.req
  if (path.startsWith('/api/') || !c.res.ok) return
  c.res.headers.set('Cache-Control', path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
}

/** Devuelve false si en esa carpeta no hay una web compilada. Se llama después de las rutas de la API. */
export function mountWeb(app: Hono, dir: string): boolean {
  const root = resolve(dir)
  const index = join(root, 'index.html')
  if (!existsSync(index)) return false

  app.use('*', cacheHeaders, serveStatic({ root }))

  // Las rutas de la web (/lobby, /game, /admin/historias) no son archivos: se responde la página
  const page = serveStatic({ path: index })
  app.get('*', (c, next) => {
    const { path } = c.req
    const isPage = path !== '/health' && !path.startsWith('/api/') && !/\.[a-z0-9]+$/i.test(path)
    return isPage ? page(c, next) : next()
  })
  return true
}
