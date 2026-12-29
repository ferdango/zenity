import type { TourStep } from '../components/Tour'

/** Recorrido del primer ingreso: solo lo que hace falta para empezar (menos de un minuto). */
export const TOUR_STEPS: TourStep[] = [
  {
    target: 'saldo',
    title: 'Tu mes y tu día',
    body: 'En grande, lo que llevas ganado en el mes. Debajo, lo que ganaste solo hoy, tu caja y lo que te deben.',
  },
  {
    target: 'consejos',
    title: 'Lo que va pasando',
    body: 'Te aviso en una frase y te digo qué hacer. Toca un aviso para ver de dónde sale.',
  },
  {
    target: 'nav-negocio',
    title: 'Mi dinero',
    body: 'Cuánto tienes, cuánto ganas y cuánto te deben.',
  },
  {
    target: 'nav-chat',
    title: 'Pregúntale',
    body: 'Pregunta lo que quieras de tu negocio. Respondo con tus números.',
  },
  {
    target: 'business',
    title: 'Tus negocios',
    body: '¿Tienes más de un RUC? Cámbialo aquí.',
  },
]
