import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { leerXlsx } from '../lib/tabla.ts'
import { crearExcel, paraArchivo } from './excel.ts'

describe('descarga en Excel', () => {
  test('lo que se guarda se vuelve a leer igual: tildes, símbolos, ceros a la izquierda y montos', async () => {
    const b = crearExcel({
      nombre: 'Ingresos',
      anchos: [12, 30, 12, 12],
      encabezado: ['Fecha', 'Descripción', 'Operación', 'Monto'],
      filas: [
        [{ fecha: '2026-10-31' }, 'Café & <Té> "Ñandú"', '006398849', 131.1],
        [null, '=1+1', '', -0.005 - 120.5],
      ],
    })
    assert.deepEqual(await leerXlsx(b), [
      ['Fecha', 'Descripción', 'Operación', 'Monto'],
      ['46326', 'Café & <Té> "Ñandú"', '006398849', '131.1'],
      ['', '=1+1', '', '-120.5'],
    ])
  })

  test('nombre de archivo sin tildes ni espacios', () => {
    assert.equal(paraArchivo('Ferretería San Martín'), 'ferreteria-san-martin')
  })
})
