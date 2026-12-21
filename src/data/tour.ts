import type { TourStep } from '../components/Tour'

/** Recorrido del primer ingreso: secciones del Inicio y cada opción de la navegación. */
export const TOUR_STEPS: TourStep[] = [
  {
    target: 'business',
    title: 'Tus negocios',
    body: 'Cada RUC tiene sus propias cuentas, movimientos y reportes. Toca aquí para cambiar de negocio o agregar otro.',
  },
  {
    target: 'saldo',
    title: 'Lo que vas ganando',
    body: 'Tu banco te dice cuánto tienes; Zenity te dice cuánto ganas: lo que vendiste menos lo que te costó. Tu saldo del banco queda al lado.',
  },
  {
    target: 'greeting',
    title: 'Tu resumen del día',
    body: 'Te saludamos con el estado de tus cuentas. Toca el ojo para ocultar o mostrar tus saldos.',
  },
  {
    target: 'consejos',
    title: 'Tus consejos',
    body: 'Zenity mira tus números todo el día y te dice qué atender hoy, qué prevenir antes de que pase y dónde puedes ganar más. Cada consejo trae el dato y qué hacer.',
  },
  {
    target: 'avance',
    title: 'Tu avance',
    body: 'Cada tarea que haces te enseña algo y suma XP: cumple tu meta del día, cuida tu racha y sube de nivel. Toca aquí para ver tu camino.',
  },
  {
    target: 'accounts',
    title: 'Tus conexiones',
    body: 'Desliza para ver cada banco, billetera, API o Excel. Toca una para ver su detalle y movimientos.',
  },
  {
    target: 'add-account',
    title: 'Ver y agregar conexiones',
    body: 'Todas tus conexiones en una lista, con su estado. Desde aquí conectas bancos, Yape, Plin, APIs o archivos.',
  },
  {
    target: 'notifications',
    title: 'Notificaciones',
    body: 'Alertas de gasto, cobros conciliados y lo que Zenity clasificó por ti.',
  },
  {
    target: 'menu',
    title: 'Menú',
    body: 'Tus negocios y los ajustes de tu cuenta, con este tutorial.',
  },
  {
    target: 'nav-inicio',
    title: 'Consejos',
    body: 'Lo que Zenity te aconseja hoy. El número rojo son las cosas para atender ahora.',
  },
  {
    target: 'nav-negocio',
    title: 'Mi negocio',
    body: 'Tus números: cómo te va en el mes, qué operación te deja más utilidad, qué gasto te hace perder más, tu caja, tus cobros y tus reportes.',
  },
  {
    target: 'nav-chat',
    title: 'Zenity',
    body: 'Pregúntale lo que quieras sobre tu negocio: responde con tus propios números.',
  },
  {
    target: 'nav-aprende',
    title: 'Aprende',
    body: 'Lecciones cortas con tus propios números. Cada paso suma XP.',
  },
  {
    target: 'nav-mas',
    title: 'Más',
    body: 'Subir tu extracto, ajustes y la demo.',
  },
]
