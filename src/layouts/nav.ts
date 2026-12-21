import { FEATURES } from '../lib/features'

export interface NavItem {
  id: string
  label: string
  /** Etiqueta corta (barra inferior) */
  short: string
  /** Material Symbol, o "spark" para el destello de Zenity */
  icon: string
  to: string
  match: (path: string) => boolean
}

/**
 * Zenity es el asesor del dueño: la app se ordena en Hoy (lo que va pasando y lo que necesita su
 * respuesta), Mi dinero (cuánto tiene, cuánto gana, cuánto le deben), Pregúntale (chat), Aprende
 * (educación financiera con recompensas) y Más (datos, herramientas y ajustes).
 */

/** Lo que el dueño responde desde un consejo: la pestaña «Hoy» sigue activa. */
const CONSEJOS_PATHS = ['/inicio', '/revisar', '/revisado']

/** Los números del negocio: la pestaña «Mi dinero» sigue activa en todos. */
const NEGOCIO_PATHS = ['/negocio', '/caja', '/cobrar', '/resultados', '/rentabilidad', '/resumen', '/personal', '/conexiones', '/conexiones/nueva']

/** Educación financiera aplicada: camino, recompensas y tienda de puntos. */
const APRENDE_PATHS = ['/progreso', '/recompensas', '/tienda', '/aprende']

/** Ajustes y herramientas secundarias. */
const MAS_PATHS = ['/mas', '/conciliacion', '/regimen', '/datos', '/cierre-caja', '/permisos', '/metricas']

const CONSEJOS: NavItem = { id: 'inicio', label: 'Hoy', short: 'Hoy', icon: 'home', to: '/inicio', match: (p) => CONSEJOS_PATHS.includes(p) }
const NEGOCIO: NavItem = {
  id: 'negocio',
  label: 'Mi dinero',
  short: 'Mi dinero',
  icon: 'wallet',
  to: '/negocio',
  match: (p) => NEGOCIO_PATHS.includes(p) || p.startsWith('/movimientos/') || p.startsWith('/conexion/'),
}
const ZENITY: NavItem = { id: 'chat', label: 'Pregúntale a Zenity', short: 'Pregúntale', icon: 'spark', to: '/chat', match: (p) => p === '/chat' }
const APRENDE: NavItem = { id: 'aprende', label: 'Aprende', short: 'Aprende', icon: 'school', to: '/progreso', match: (p) => APRENDE_PATHS.includes(p) }
const MAS: NavItem = { id: 'mas', label: 'Más', short: 'Más', icon: 'apps', to: '/mas', match: (p) => MAS_PATHS.includes(p) }

/** Menú lateral (escritorio): lo principal del consejero y los números que más se usan. */
export const PRIMARY_NAV: NavItem[] = [
  CONSEJOS,
  NEGOCIO,
  { id: 'caja', label: 'Caja', short: 'Caja', icon: 'monitoring', to: '/caja', match: (p) => p === '/caja' },
  { id: 'cobrar', label: 'Cobros', short: 'Cobros', icon: 'payments', to: '/cobrar', match: (p) => p === '/cobrar' },
  { id: 'rentabilidad', label: 'Dónde ganas y pierdes', short: 'Dónde gano', icon: 'emoji_events', to: '/rentabilidad', match: (p) => p === '/rentabilidad' },
  { id: 'revisar', label: 'Por revisar', short: 'Revisar', icon: 'fact_check', to: '/revisar', match: (p) => p === '/revisar' },
  MAS,
]

/** Barra inferior del celular: Hoy · Mi dinero · Pregúntale · Aprende · Más. */
export const BOTTOM_NAV: NavItem[] = [CONSEJOS, NEGOCIO, ZENITY, APRENDE, MAS]

/** Herramientas del dueño (menú lateral): solo lo que usa en el día a día. */
export const TOOLS_NAV: NavItem[] = [
  { id: 'resultados', label: 'Estado de resultados', short: 'Resultados', icon: 'receipt_long', to: '/resultados', match: (p) => p === '/resultados' },
  { id: 'progreso', label: 'Aprende · Tu camino', short: 'Aprende', icon: 'school', to: '/progreso', match: (p) => p === '/progreso' },
  { id: 'tienda', label: 'Tienda de puntos', short: 'Tienda', icon: 'storefront', to: '/tienda', match: (p) => p === '/tienda' },
  { id: 'recompensas', label: 'Recompensas', short: 'Recompensas', icon: 'redeem', to: '/recompensas', match: (p) => p === '/recompensas' },
  { id: 'conexiones', label: 'Conexiones', short: 'Conexiones', icon: 'link', to: '/conexiones', match: (p) => p.startsWith('/conexion') },
  ...(FEATURES.cierreCaja
    ? [{ id: 'cierre-caja', label: 'Cierre de caja', short: 'Cierre', icon: 'point_of_sale', to: '/cierre-caja', match: (p: string) => p === '/cierre-caja' }]
    : []),
  { id: 'personal', label: 'Gasto personal', short: 'Personal', icon: 'person', to: '/personal', match: (p) => p === '/personal' },
  { id: 'chat', label: 'Pregúntale a Zenity', short: 'Zenity', icon: 'spark', to: '/chat', match: (p) => p === '/chat' },
  ...(FEATURES.herramientasAvanzadas
    ? [
        { id: 'conciliacion', label: 'Conciliación', short: 'Conciliación', icon: 'rule', to: '/conciliacion', match: (p: string) => p === '/conciliacion' },
        { id: 'regimen', label: 'Simulador de régimen', short: 'Régimen', icon: 'balance', to: '/regimen', match: (p: string) => p === '/regimen' },
        { id: 'aprende', label: 'Aprende', short: 'Aprende', icon: 'school', to: '/aprende', match: (p: string) => p === '/aprende' },
        { id: 'datos', label: 'Datos de entrenamiento', short: 'Datos', icon: 'database', to: '/datos', match: (p: string) => p === '/datos' },
      ]
    : []),
]

/** Pantallas del prototipo anterior (reportes, chat y conexiones). */
export const REPORTS_NAV: NavItem[] = !FEATURES.herramientasAvanzadas ? [] : [
  { id: 'income', label: 'Ingresos', short: 'Ingresos', icon: 'trending_up', to: '/movimientos/ingresos', match: (p) => p === '/movimientos/ingresos' },
  { id: 'expense', label: 'Egresos', short: 'Egresos', icon: 'trending_down', to: '/movimientos/egresos', match: (p) => p === '/movimientos/egresos' },
  { id: 'balance', label: 'Balance', short: 'Balance', icon: 'bar_chart', to: '/resumen', match: (p) => p === '/resumen' },
  { id: 'review', label: 'Revisado por Zenity', short: 'Revisado', icon: 'checklist', to: '/revisado', match: (p) => p === '/revisado' },
]

/** Rutas de primer nivel: entre ellas se usa la transición "fade through" de Material 3. */
export function isTabRoute(path: string): boolean {
  return (
    PRIMARY_NAV.some((item) => item.to === path) ||
    BOTTOM_NAV.some((item) => item.to === path) ||
    path === '/inicio' ||
    path === '/resumen' ||
    path === '/chat' ||
    path.startsWith('/movimientos/') ||
    path.startsWith('/sunat/')
  )
}

/** Rutas que muestran la barra de navegación inferior en móvil (las pestañas y los números que se abren desde ellas). */
export function showsBottomNav(path: string): boolean {
  return (
    BOTTOM_NAV.some((item) => item.to === path) ||
    ['/revisar', '/cobrar', '/caja', '/resultados', '/rentabilidad', '/resumen'].includes(path) ||
    path.startsWith('/movimientos/')
  )
}
