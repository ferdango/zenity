/** Todo ícono que nombra el código tiene su dibujo (si no, se vería un hueco). */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { icono, NOMBRES_ICONOS } from './iconos.ts'

/** No son dibujos del set: la Z de Zenity y las flechas propias de las tarjetas de cifras */
const PROPIOS = new Set(['spark', 'up', 'down'])
const RAIZ = new URL('..', import.meta.url).pathname
const archivos = (readdirSync(decodeURIComponent(RAIZ), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !/\.test\.ts$|iconos\.ts$/.test(f))

test('los íconos que usa la app existen', () => {
  const faltan = new Set<string>()
  for (const f of archivos) {
    const codigo = readFileSync(join(decodeURIComponent(RAIZ), f), 'utf8')
    for (const m of codigo.matchAll(/(?:<Icon\b[^>]*?\bname=|\b(?:icon|icono|leadingIcon|trailingIcon)[=:]\s*)\{?['"]([a-z][a-z_0-9]*)['"]/g)) {
      if (!icono(m[1]) && !PROPIOS.has(m[1])) faltan.add(`${m[1]} (${f})`)
    }
    // <Icon name={condición ? 'a' : 'b'} />
    for (const m of codigo.matchAll(/<Icon\b[^>]*?\bname=\{([^}]*)\}/g)) {
      for (const n of m[1].matchAll(/[?:]\s*'([a-z][a-z_0-9]*)'/g)) if (!icono(n[1]) && !PROPIOS.has(n[1])) faltan.add(`${n[1]} (${f})`)
    }
  }
  assert.deepEqual([...faltan], [])
})

test('los dibujos no se salen de la cuadrícula', () => {
  for (const nombre of NOMBRES_ICONOS) {
    const trazos = Object.values(icono(nombre) ?? {}).join('')
    assert.ok(trazos.length > 0, nombre)
    for (const n of trazos.match(/-?\d*\.?\d+/g) ?? []) assert.ok(Number(n) >= 0 && Number(n) <= 24, `${nombre}: ${n}`)
  }
})
