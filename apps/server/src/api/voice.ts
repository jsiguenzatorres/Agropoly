import { Hono } from 'hono'

const app = new Hono()

// POST /api/voice/generate
// Body: { mascot: string, text: string, emotion: string }
app.post('/generate', async c => {
  // `emotion` se leerá al implementar ElevenLabs. Antes de conectar un servicio de pago, esta
  // ruta necesita sesión o cupo: hoy es pública.
  const body = await c.req.json().catch(() => null) as { mascot?: unknown; text?: unknown } | null

  if (!body || typeof body.mascot !== 'string' || typeof body.text !== 'string' || !body.mascot || !body.text) {
    return c.json({ error: 'mascot and text are required' }, 400)
  }

  // TODO: implement ElevenLabs + Supabase Storage cache
  // See: AGROPOLY-REACT-Dev-Guide.md — PROMPT F3.2
  return c.json({
    url: '',
    cached: false,
    duration: 0,
    message: 'Voice generation not yet implemented',
  })
})

export default app
