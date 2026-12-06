import { describe, it, expect, vi, beforeEach } from 'vitest'
import { speakLine, prefetchVoices, resetVoicePlayer, resetPrefetch, type PlayerDeps, type AudioLike, type PrefetchDeps } from './voice-player'
import type { VoiceManifest } from './voice-lines'

const TEXT = '¡Tu turno! ¡Lanzá los dados con todo!'
const withFile: VoiceManifest = { version: 1, lines: { 'maicita-turno': { file: 'maicita/maicita-turno.webm', bytes: 12000 } } }
const empty: VoiceManifest = { version: 1, lines: {} }

function fakeAudio(playImpl: () => Promise<void> = async () => {}): AudioLike & { url: string } {
  return { url: '', volume: 1, currentTime: 0, onended: null, onerror: null, play: vi.fn(playImpl), pause: vi.fn() }
}

function deps(manifest: VoiceManifest, audio = fakeAudio()) {
  const release = vi.fn()
  const d: PlayerDeps & { audio: ReturnType<typeof fakeAudio>; release: ReturnType<typeof vi.fn> } = {
    fetchManifest: async () => manifest,
    createAudio: vi.fn((url: string) => { audio.url = url; return audio }),
    fallback: vi.fn(),
    stopFallback: vi.fn(),
    duck: vi.fn(() => release),
    masterVolume: () => 0.5,
    audio, release,
  }
  return d
}

beforeEach(() => { resetVoicePlayer(); resetPrefetch() })

describe('speakLine', () => {
  it('con grabación: la reproduce, baja música/ambiente y respeta el volumen general', async () => {
    const d = deps(withFile)
    expect(await speakLine('maicita', TEXT, { volume: 0.8 }, d)).toBe('recorded')
    expect(d.audio.url).toBe('/voices/maicita/maicita-turno.webm')
    expect(d.audio.volume).toBeCloseTo(0.4)           // 0.8 × 0.5
    expect(d.duck).toHaveBeenCalled()
    expect(d.fallback).not.toHaveBeenCalled()
    d.audio.onended?.()
    expect(d.release).toHaveBeenCalled()              // la atenuación se libera al terminar
  })
  it('sin manifiesto o sin esa frase: usa la voz del dispositivo con el texto limpio', async () => {
    const d = deps(empty)
    expect(await speakLine('maicita', TEXT, undefined, d)).toBe('fallback')
    expect(d.fallback).toHaveBeenCalledWith(TEXT, undefined)
    const d2 = deps(withFile)
    expect(await speakLine('maicita', 'Frase fuera del guion ⚡', undefined, d2)).toBe('fallback')
    expect(d2.fallback).toHaveBeenCalledWith('Frase fuera del guion', undefined)
  })
  it('si el audio no se puede reproducir (formato, sin caché, autoplay): cae a la voz del dispositivo', async () => {
    const d = deps(withFile, fakeAudio(async () => { throw new Error('NotSupportedError') }))
    expect(await speakLine('maicita', TEXT, { rate: 1.1 }, d)).toBe('fallback')
    expect(d.fallback).toHaveBeenCalledWith(TEXT, { rate: 1.1 })
    expect(d.release).toHaveBeenCalled()               // no deja la música atenuada
  })
  it('si falla pedir el manifiesto: también cae a la voz del dispositivo', async () => {
    const d = deps(withFile)
    d.fetchManifest = async () => { throw new Error('offline') }
    expect(await speakLine('maicita', TEXT, undefined, d)).toBe('fallback')
  })
  it('una frase nueva corta la anterior', async () => {
    const a1 = fakeAudio(); const d1 = deps(withFile, a1)
    await speakLine('maicita', TEXT, undefined, d1)
    const a2 = fakeAudio(); const d2 = deps(withFile, a2)
    await speakLine('maicita', TEXT, undefined, d2)
    expect(a1.pause).toHaveBeenCalled()
  })
})

describe('prefetchVoices', () => {
  const pf = (over: Partial<PrefetchDeps> = {}) => {
    const fetchFile = vi.fn(async () => {})
    const d: PrefetchDeps = { fetchManifest: async () => ({ version: 1, lines: {
      'maicita-turno': { file: 'maicita/maicita-turno.webm', bytes: 1 },
      'maicita-compra': { file: 'maicita/maicita-compra.webm', bytes: 1 },
    } }), fetchFile, online: () => true, saveData: () => false, ...over }
    return { d, fetchFile }
  }
  it('baja todos los archivos una vez', async () => {
    const { d, fetchFile } = pf()
    expect(await prefetchVoices(d)).toBe(2)
    expect(fetchFile).toHaveBeenCalledTimes(2)
    expect(await prefetchVoices(d)).toBe(0)   // ya se hizo en esta sesión
  })
  it('no descarga sin conexión ni con ahorro de datos', async () => {
    const a = pf({ online: () => false }); expect(await prefetchVoices(a.d)).toBe(0); expect(a.fetchFile).not.toHaveBeenCalled()
    const b = pf({ saveData: () => true }); expect(await prefetchVoices(b.d)).toBe(0); expect(b.fetchFile).not.toHaveBeenCalled()
  })
  it('sin archivos grabados no hace nada', async () => {
    const { d, fetchFile } = pf({ fetchManifest: async () => empty })
    expect(await prefetchVoices(d)).toBe(0)
    expect(fetchFile).not.toHaveBeenCalled()
  })
  it('si un archivo falla, se detiene y se reintenta en la próxima partida', async () => {
    const { d } = pf({ fetchFile: vi.fn(async () => { throw new Error('x') }) })
    expect(await prefetchVoices(d)).toBe(0)
    const ok = pf()
    expect(await prefetchVoices(ok.d)).toBe(2)
  })
})
