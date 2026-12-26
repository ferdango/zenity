import excel from '../assets/brands/excel.svg'
import googleSheets from '../assets/brands/google-sheets.svg'
import type { Source } from './mock'

const BANK_COPY = 'Lee tu saldo y tus movimientos'

export const SOURCES: Source[] = [
  {
    id: 'bcp',
    name: 'Banco de Crédito del Perú',
    description: BANK_COPY,
    kind: 'bank',
    badge: { label: 'Nuevo', tone: 'pink' },
    logo: { type: 'monogram', text: 'BCP', theme: 'bcp' },
    theme: 'navy',
  },
  {
    id: 'bbva',
    name: 'BBVA Perú',
    description: BANK_COPY,
    kind: 'bank',
    badge: { label: 'Nuevo', tone: 'pink' },
    logo: { type: 'monogram', text: 'BBVA', theme: 'bbva' },
    theme: 'blue',
  },
  {
    id: 'pichincha',
    name: 'Banco Pichincha',
    description: BANK_COPY,
    kind: 'bank',
    badge: { label: 'Rápido', tone: 'orange' },
    logo: { type: 'monogram', text: 'P', theme: 'pichincha' },
    theme: 'yellow',
  },
  {
    id: 'scotiabank',
    name: 'Scotiabank Perú',
    description: BANK_COPY,
    kind: 'bank',
    badge: { label: 'Nuevo', tone: 'pink' },
    logo: { type: 'monogram', text: 'S', theme: 'scotiabank' },
    theme: 'red',
  },
  {
    id: 'yape',
    name: 'Yape',
    description: 'Tus cobros con QR y celular',
    kind: 'wallet',
    badge: { label: 'Nuevo', tone: 'pink' },
    logo: { type: 'monogram', text: 'yape', theme: 'yape' },
    avatar: 'yape',
    settlesIn: 'tu cuenta BCP',
    theme: 'grape',
  },
  {
    id: 'plin',
    name: 'Plin',
    description: 'Tus cobros con Plin',
    kind: 'wallet',
    badge: { label: 'Nuevo', tone: 'pink' },
    logo: { type: 'monogram', text: 'plin', theme: 'plin' },
    avatar: 'plin',
    settlesIn: 'tu cuenta BBVA, Interbank o Scotiabank',
    theme: 'teal',
  },
  {
    id: 'api',
    name: 'API externa',
    description: 'Conecta tu sistema de ventas',
    kind: 'api',
    logo: { type: 'icon', icon: 'api', tile: 'var(--z-card-purple)' },
    simulateError: true,
    theme: 'purple',
  },
  {
    id: 'excel',
    name: 'Excel como base de datos',
    description: 'Sube tus hojas de cálculo',
    kind: 'file',
    logo: { type: 'image', src: excel },
    upload: { label: 'Importar Excel', accept: '.xlsx,.xls,.csv' },
    autoImport: {
      icon: 'cloud_sync',
      title: 'Se lee desde tu nube',
      detail: 'Zenity abre el Excel desde OneDrive o Google Drive cada vez que lo guardas.',
    },
    theme: 'green',
  },
  {
    id: 'google-sheets',
    name: 'Google Sheets',
    description: 'Lee tus hojas de cálculo de Google',
    kind: 'file',
    logo: { type: 'image', src: googleSheets },
    autoImport: {
      icon: 'sync',
      title: 'Sincronizada con Google',
      detail: 'Cada cambio en la hoja llega a Zenity en minutos.',
    },
    theme: 'green',
  },
  {
    id: 'pdf',
    name: 'Archivo PDF',
    description: 'Sube estados de cuenta y comprobantes',
    kind: 'file',
    logo: { type: 'icon', icon: 'picture_as_pdf', tile: '#e5322d' },
    avatar: 'pdf',
    upload: { label: 'Importar PDF', accept: '.pdf' },
    autoImport: {
      icon: 'forward_to_inbox',
      title: 'Se toma de tu correo',
      detail: 'Zenity busca los estados de cuenta que te envía tu banco y los importa apenas llegan.',
    },
    theme: 'slate',
  },
]

export function getSource(id: string | null | undefined): Source | undefined {
  return SOURCES.find((s) => s.id === id)
}
