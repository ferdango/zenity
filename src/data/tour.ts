import type { TourStep } from '../components/Tour'

/** Recorrido del primer ingreso: solo lo que hace falta para empezar (menos de un minuto). */
export const TOUR_STEPS: TourStep[] = [
  {
    target: 'saldo',
    title: 'Tu día y tu mes',
    body: 'Cuánto vendiste hoy, cuánto te falta para empezar a ganar y cuánto llevas ganado en el mes.',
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
