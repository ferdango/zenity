/** Crea un Excel (.xlsx) de una hoja sin dependencias: un ZIP sin comprimir con el XML mínimo. */

/** Texto, monto en soles o fecha («AAAA-MM-DD»). */
export type Celda = string | number | { fecha: string } | null

export interface HojaExcel {
  nombre: string
  /** Ancho de cada columna, en caracteres */
  anchos: number[]
  encabezado: string[]
  filas: Celda[][]
  /** Filas (desde 0) que van en negrita: subtotales y totales */
  destacadas?: number[]
}

/* Estilos de `styles.xml`, por posición */
const NORMAL = 0
const NEGRITA = 1
const MONTO = 2
const MONTO_NEGRITA = 3
const FECHA = 4

const xml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    // Caracteres de control que el XML no admite
    // oxlint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')

const letra = (i: number) => String.fromCharCode(65 + i)

/** Excel cuenta los días desde el 30/12/1899. */
const diaExcel = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000 + 25_569

function celdaXml(c: Celda, ref: string, negrita: boolean): string {
  if (c === null) return ''
  // Los textos van como texto: Excel nunca los toma por fórmulas ni quita ceros de la izquierda
  if (typeof c === 'string') return `<c r="${ref}" s="${negrita ? NEGRITA : NORMAL}" t="inlineStr"><is><t xml:space="preserve">${xml(c)}</t></is></c>`
  if (typeof c === 'number') return `<c r="${ref}" s="${negrita ? MONTO_NEGRITA : MONTO}"><v>${Math.round(c * 100) / 100}</v></c>`
  return `<c r="${ref}" s="${FECHA}"><v>${diaExcel(c.fecha)}</v></c>`
}

function hojaXml(h: HojaExcel): string {
  const fila = (celdas: Celda[], n: number, negrita: boolean) => `<row r="${n}">${celdas.map((c, i) => celdaXml(c, `${letra(i)}${n}`, negrita)).join('')}</row>`
  return `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${h.anchos
    .map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`)
    .join('')}</cols><sheetData>${fila(h.encabezado, 1, true)}${h.filas.map((f, i) => fila(f, i + 2, !!h.destacadas?.includes(i))).join('')}</sheetData></worksheet>`
}

const ESTILOS =
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/><xf xfId="0" numFmtId="4" applyNumberFormat="1"/><xf xfId="0" numFmtId="4" fontId="1" applyNumberFormat="1" applyFont="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'

export function crearExcel(h: HojaExcel): Uint8Array<ArrayBuffer> {
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const paquete = 'http://schemas.openxmlformats.org/package/2006'
  const tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
  const archivos: [string, string][] = [
    [
      '[Content_Types].xml',
      `<Types xmlns="${paquete}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${tipo}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}.styles+xml"/></Types>`,
    ],
    ['_rels/.rels', `<Relationships xmlns="${paquete}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    // Excel admite 31 caracteres en el nombre de la hoja y no acepta : \ / ? * [ ]
    ['xl/workbook.xml', `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="${xml(h.nombre.replace(/[:\\/?*[\]]/g, ' ').slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    [
      'xl/_rels/workbook.xml.rels',
      `<Relationships xmlns="${paquete}/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', ESTILOS],
    ['xl/worksheets/sheet1.xml', hojaXml(h)],
  ]
  return zip(archivos.map(([nombre, texto]) => [nombre, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${texto}`]))
}

/* ── ZIP sin comprimir ─────────────────────────────────────────── */

function crc32(b: Uint8Array): number {
  let crc = ~0
  for (const byte of b) {
    crc ^= byte
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return ~crc >>> 0
}

function zip(archivos: [string, string][]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder()
  const locales: Uint8Array[] = []
  const central: Uint8Array[] = []
  let offset = 0
  for (const [nombre, texto] of archivos) {
    const n = enc.encode(nombre)
    const datos = enc.encode(texto)
    // Campos comunes de las dos cabeceras: versión, UTF-8, sin comprimir, fecha fija (01/01/1980), CRC y tamaños
    const comun = new DataView(new ArrayBuffer(26))
    comun.setUint16(0, 20, true)
    comun.setUint16(2, 0x0800, true)
    comun.setUint16(8, 0x21, true)
    comun.setUint32(10, crc32(datos), true)
    comun.setUint32(14, datos.length, true)
    comun.setUint32(18, datos.length, true)
    comun.setUint16(22, n.length, true)
    const base = new Uint8Array(comun.buffer)
    locales.push(new Uint8Array([0x50, 0x4b, 3, 4]), base, n, datos)
    const fin = new DataView(new ArrayBuffer(14))
    fin.setUint32(10, offset, true)
    central.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), base, new Uint8Array(fin.buffer), n)
    offset += 30 + n.length + datos.length
  }
  const largo = central.reduce((s, p) => s + p.length, 0)
  const cierre = new DataView(new ArrayBuffer(22))
  cierre.setUint32(0, 0x06054b50, true)
  cierre.setUint16(8, archivos.length, true)
  cierre.setUint16(10, archivos.length, true)
  cierre.setUint32(12, largo, true)
  cierre.setUint32(16, offset, true)
  const salida = new Uint8Array(offset + largo + 22)
  let p = 0
  for (const parte of [...locales, ...central, new Uint8Array(cierre.buffer)]) {
    salida.set(parte, p)
    p += parte.length
  }
  return salida
}

/** «Ferretería San Martín» → «ferreteria-san-martin», para nombres de archivo. */
export function paraArchivo(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}
