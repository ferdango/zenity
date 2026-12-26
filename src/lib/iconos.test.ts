/** Todo ícono que nombra el código existe en la familia generada (si no, se vería un hueco). */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { ICONOS } from './iconos.ts'

/** No son íconos de la familia: la Z de Zenity y las flechas propias de las tarjetas de cifras */
const PROPIOS = new Set(['spark', 'up', 'down'])
const RAIZ = new URL('..', import.meta.url).pathname
const archivos = (readdirSync(decodeURIComponent(RAIZ), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !/\.test\.ts$|iconos\.ts$/.test(f))

test('los íconos que usa la app existen', () => {
  const faltan = new Set<string>()
  for (const f of archivos) {
    const codigo = readFileSync(join(decodeURIComponent(RAIZ), f), 'utf8')
    for (const m of codigo.matchAll(/(?:<Icon\b[^>]*?\bname=|\b(?:icon|icono|leadingIcon|trailingIcon)[=:]\s*)\{?['"]([a-z][a-z_0-9]*)['"]/g)) {
      if (!(m[1] in ICONOS) && !PROPIOS.has(m[1])) faltan.add(`${m[1]} (${f})`)
    }
    // <Icon name={condición ? 'a' : 'b'} />
    for (const m of codigo.matchAll(/<Icon\b[^>]*?\bname=\{([^}]*)\}/g)) {
      for (const n of m[1].matchAll(/[?:]\s*'([a-z][a-z_0-9]*)'/g)) if (!(n[1] in ICONOS) && !PROPIOS.has(n[1])) faltan.add(`${n[1]} (${f})`)
    }
  }
  assert.deepEqual([...faltan], [])
})
