import { describe, it, expect } from 'vitest'
import { NARRATORS, pickVoice, genderOfVoice, voiceTone, localeRank } from './narrators'

const v = (name: string, lang: string) => ({ name, lang })

describe('género de la voz', () => {
  it('lo deduce del nombre, con o sin acentos, sin confundir "female" con "male"', () => {
    expect(genderOfVoice('Microsoft Raúl - Spanish (Mexico)')).toBe('m')
    expect(genderOfVoice('Microsoft Sabina - Spanish (Mexico)')).toBe('f')
    expect(genderOfVoice('Spanish Female')).toBe('f')
    expect(genderOfVoice('Google español de Estados Unidos')).toBeNull()
  })
})

describe('elección de voz', () => {
  it('prefiere cualquier acento latino antes que España (también es-US y con guion bajo)', () => {
    const voices = [v('Monica', 'es-ES'), v('Google español', 'es_US')]
    expect(pickVoice(voices, NARRATORS.maicita)?.lang).toBe('es_US')
    expect(localeRank(v('x', 'es-SV'))).toBeLessThan(localeRank(v('x', 'es-ES'))!)
    expect(localeRank(v('David', 'en-US'))).toBeNull()
  })
  it('da voz masculina a los personajes masculinos y femenina a los femeninos', () => {
    const voices = [v('Microsoft Sabina', 'es-MX'), v('Microsoft Raul', 'es-MX')]
    expect(pickVoice(voices, NARRATORS.don_fomento)?.name).toBe('Microsoft Raul')
    expect(pickVoice(voices, NARRATORS.la_canche)?.name).toBe('Microsoft Sabina')
  })
  it('con varias voces del mismo género, no todos usan la misma', () => {
    const voices = [v('Jorge', 'es-MX'), v('Juan', 'es-MX'), v('Paulina', 'es-MX')]
    expect(pickVoice(voices, NARRATORS.don_fomento)?.name).not.toBe(pickVoice(voices, NARRATORS.don_cafe)?.name)
  })
  it('sin voces en español no elige ninguna', () => {
    expect(pickVoice([v('David', 'en-US')], NARRATORS.maicita)).toBeNull()
  })
})

describe('tono', () => {
  it('con una sola voz en el celular, hombres y mujeres igual suenan distinto', () => {
    const only = 'Google español de Estados Unidos'
    const male = voiceTone(NARRATORS.don_fomento, only).pitch
    const female = voiceTone(NARRATORS.maicita, only).pitch
    expect(male).toBeLessThan(0.75)
    expect(female).toBeGreaterThan(1.2)
  })
  it('cada personaje tiene nombre y un tono propio', () => {
    const tones = Object.values(NARRATORS).map(n => voiceTone(n, null).pitch)
    expect(new Set(tones).size).toBe(tones.length)
    for (const n of Object.values(NARRATORS)) expect(n.name.length).toBeGreaterThan(2)
  })
})
