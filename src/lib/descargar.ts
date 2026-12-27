/** Descarga un Excel creado en el navegador. */
export function descargarExcel(nombre: string, bytes: Uint8Array<ArrayBuffer>) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${nombre}.xlsx`
  link.click()
  URL.revokeObjectURL(url)
}
