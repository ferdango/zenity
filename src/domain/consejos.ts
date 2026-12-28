/**
 * Zenity como consejero: convierte los datos del negocio en consejos concretos, cada uno con el dato
 * que lo respalda y opciones para actuar. Tres momentos:
 *  - «ahora»: algo que está pasando hoy y conviene atender mientras sucede;
 *  - «prevenir»: algo que va a pasar y todavía se puede evitar o preparar;
 *  - «oportunidad»: algo que el negocio puede hacer para ganar más o perder menos.
 * Lo que solo el dueño puede responder (confirmar un pago, revisar un movimiento dudoso) va marcado
 * como `tuRespuesta`. Función pura: la pantalla solo los ordena y los muestra.
 */
import type { CashflowResult } from './cashflow.ts'
import { textoAlerta, tramoBajoColchon } from './cashflow.ts'
import type { Cobranza } from './collections.ts'
import type { TipoDecision } from './decision.ts'
import type { Rentabilidad } from './rentabilidad.ts'
import type { EstadoResultados, GananciaHoy } from './resultados.ts'
import type { ResumenSunat } from './sunat.ts'
import { diffDays, fmtDiaTexto, fmtSolesCorto, round2 } from './util.ts'

export type Momento = 'ahora' | 'prevenir' | 'oportunidad'
export type TonoConsejo = 'riesgo' | 'atencion' | 'bien' | 'info'
/** Tema del consejo: si la decisión de la semana ya trata el mismo tema, el consejo no se repite. */
export type TemaConsejo = TipoDecision | 'revisar' | 'confirmar' | 'ventas' | 'margen' | 'gastos' | 'configurar' | 'operacion' | 'perdida'

export interface OpcionConsejo {
  label: string
  to: string
  /** Qué cambia en tus números si lo haces */
  efecto?: string
}

/** La cifra que resume el consejo («S/ 4,130 vencido»). */
export interface CifraConsejo {
  /** Monto en soles (se oculta con «Ocultar saldos») */
  monto?: number
  /** Texto cuando no es un monto («40%») */
  texto?: string
  etiqueta: string
}

export interface Consejo {
  id: string
  momento: Momento
  tema: TemaConsejo
  tono: TonoConsejo
  icon: string
  /** Lo que pasa, en una frase corta */
  titulo: string
  /** Qué hacer, en una frase corta y simple */
  indicacion: string
  /** El porqué: el dato que lo respalda */
  dato: string
  /** «Hoy», «En 5 días», «Vence el 20/12» */
  cuando: string
  cifra?: CifraConsejo
  opciones: OpcionConsejo[]
  /** Zenity necesita una respuesta del dueño para seguir */
  tuRespuesta?: boolean
  /** Mayor = más arriba */
  prioridad: number
}

export interface EntradaConsejos {
  hoy: string
  caja: CashflowResult
  cobranzas: Cobranza[]
  /** Pagos que Zenity encontró pero no puede confirmar sola */
  cobrosPorConfirmar: number
  /** Movimientos con poca confianza que el dueño debe mirar */
  porRevisar: number
  sunat: ResumenSunat
  ganancia: GananciaHoy | null
  /** Estado de resultados, del mes más antiguo al actual */
  resultados: EstadoResultados[]
  gastoPersonalMes: number
  /** Faltan pasos de configuración (permisos de datos, datos del negocio) */
  configPendiente: boolean
  /** Qué operación deja más utilidad y qué gasto hace perder más (últimos 90 días) */
  rentabilidad?: Rentabilidad | null
}

export const MOMENTO_LABEL: Record<Momento, { titulo: string; detalle: string }> = {
  ahora: { titulo: 'Atiende ahora', detalle: 'Está pasando hoy' },
  prevenir: { titulo: 'Prevén lo que viene', detalle: 'Aún estás a tiempo' },
  oportunidad: { titulo: 'Para ganar más', detalle: 'Ideas con tus números' },
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
const enDias = (d: number) => (d <= 0 ? 'Hoy' : d === 1 ? 'Mañana' : `En ${d} días`)
const pct = (x: number) => `${Math.round(x * 100)}%`

export function consejos(e: EntradaConsejos): Consejo[] {
  const lista: Consejo[] = []
  const { caja } = e

  /* Caja: el bache que viene (o la tranquilidad de que no hay) */
  if (caja.alerta) {
    // El día en que empieza a faltar (el mismo que muestran el aviso y el semáforo de Caja)
    const cero = caja.alerta.cruza === 'CERO'
    const desde = (cero ? caja.serie.find((p) => p.base < 0)?.fecha : tramoBajoColchon(caja.serie, caja.colchon)?.desde) ?? caja.alerta.fecha
    const dias = diffDays(e.hoy, desde)
    lista.push({
      id: 'caja',
      momento: dias <= 7 ? 'ahora' : 'prevenir',
      tema: 'caja',
      tono: cero ? 'riesgo' : 'atencion',
      icon: 'warning',
      titulo: cero ? 'Te vas a quedar sin plata' : 'Tu caja se pone justa',
      indicacion: `Cobra lo que te deben o mueve un pago antes del ${fmtDiaTexto(desde)}.`,
      dato: `${textoAlerta(caja.alerta)} Tu colchón es de ${fmtSolesCorto(Math.round(caja.colchon))}.`,
      cuando: enDias(dias),
      cifra: { monto: Math.round(caja.alerta.saldo), etiqueta: `lo más bajo, el ${fmtDiaTexto(caja.alerta.fecha)}` },
      opciones: [
        ...caja.acciones.filter((a) => a.to && !a.disabled).map((a) => ({ label: a.texto, to: a.to! })),
        { label: 'Ver mi caja', to: '/caja' },
      ].slice(0, 2),
      prioridad: cero ? 100 : 90 - Math.min(dias, 30),
    })
  } else {
    lista.push({
      id: 'caja-sana',
      momento: 'prevenir',
      tema: 'caja',
      tono: 'bien',
      icon: 'verified',
      titulo: 'Tu caja está bien',
      indicacion: 'No hace falta hacer nada por ahora.',
      dato: `En los próximos 60 días lo más bajo que llega es ${fmtSolesCorto(Math.round(caja.minimo.base))} el ${fmtDiaTexto(caja.minimo.fecha)}, y siempre te alcanza para una semana de gastos.`,
      cuando: '60 días',
      cifra: { monto: Math.round(caja.minimo.base), etiqueta: 'lo más bajo de tu caja' },
      opciones: [{ label: 'Ver mi caja', to: '/caja' }],
      prioridad: 5,
    })
  }

  /* Cobros: lo vencido se atiende hoy; lo que vence esta semana se previene */
  const vencidas = e.cobranzas.filter((c) => c.diasVencidos > 0 && !c.promesa).sort((x, y) => y.diasVencidos - x.diasVencidos)
  if (vencidas.length) {
    const total = round2(vencidas.reduce((s, c) => s + c.monto, 0))
    const peor = vencidas[0]
    lista.push({
      id: 'cobrar-vencido',
      momento: 'ahora',
      tema: 'cobrar',
      tono: peor.diasVencidos > 30 ? 'riesgo' : 'atencion',
      icon: 'payments',
      titulo: vencidas.length === 1 ? 'Tienes un cobro vencido' : `Tienes ${vencidas.length} cobros vencidos`,
      indicacion: `Escríbele hoy a ${peor.comprobante.nombreContraparte.replace(/\.+$/, '')}.`,
      dato: `${plural(vencidas.length, 'factura vencida', 'facturas vencidas')}. La más atrasada es de ${peor.comprobante.nombreContraparte}: ${plural(peor.diasVencidos, 'día', 'días')}. Cuanto más esperas, más difícil es cobrar.`,
      cuando: 'Hoy',
      cifra: { monto: total, etiqueta: vencidas.length === 1 ? 'vencido' : `vencido en ${vencidas.length} facturas` },
      opciones: [{ label: 'Cobrar por WhatsApp', to: '/cobrar', efecto: `Entra ${fmtSolesCorto(total)} a tu caja` }],
      prioridad: 80 + Math.min(peor.diasVencidos, 15),
    })
  }
  const porVencer = e.cobranzas.filter((c) => c.diasVencidos <= 0 && c.diasVencidos >= -7)
  if (porVencer.length) {
    const total = round2(porVencer.reduce((s, c) => s + c.monto, 0))
    lista.push({
      id: 'cobrar-semana',
      momento: 'prevenir',
      tema: 'cobrar',
      tono: 'info',
      icon: 'event',
      titulo: 'Esta semana vencen cobros',
      indicacion: 'Mándales un recordatorio amable antes.',
      dato: `${plural(porVencer.length, 'factura', 'facturas')}. Un recordatorio amable antes del vencimiento evita atrasos.`,
      cuando: 'Esta semana',
      cifra: { monto: total, etiqueta: 'por cobrar esta semana' },
      opciones: [{ label: 'Avisar a mis clientes', to: '/cobrar' }],
      prioridad: 40,
    })
  }

  /* SUNAT: separar la plata antes del vencimiento */
  if (e.sunat.total > 0 && e.sunat.dias >= 0 && e.sunat.dias <= 15) {
    const alcanza = caja.saldoInicial >= e.sunat.total + caja.colchon
    lista.push({
      id: 'sunat',
      momento: e.sunat.dias <= 3 ? 'ahora' : 'prevenir',
      tema: 'sunat',
      tono: e.sunat.dias <= 3 ? 'atencion' : 'info',
      icon: 'account_balance',
      titulo: 'Se viene el pago a SUNAT',
      indicacion: alcanza ? 'Separa esa plata desde hoy.' : 'Cobra o mueve un pago para llegar.',
      dato: `IGV y renta${e.sunat.estimado ? ' (estimados)' : ''} vencen el ${fmtDiaTexto(e.sunat.vence)}. ${alcanza ? 'Hoy te alcanza y te sigue quedando una semana de gastos.' : 'Hoy, si lo pagas, te quedaría menos de una semana de gastos.'}`,
      cuando: enDias(e.sunat.dias),
      cifra: { monto: Math.round(e.sunat.total), etiqueta: `vence el ${fmtDiaTexto(e.sunat.vence)}` },
      opciones: [{ label: 'Ver mi caja', to: '/caja' }],
      prioridad: e.sunat.dias <= 3 ? 75 : 45 - e.sunat.dias,
    })
  }

  /* Ventas de hoy contra un día normal: actuar mientras pasa */
  const g = e.ganancia
  if (g && g.ganancia !== null && g.promedioDia && g.promedioDia > 0) {
    const ratio = g.ganancia / g.promedioDia
    if (g.ventas > 0 && ratio < 0.6) {
      lista.push({
        id: 'ventas-bajas',
        momento: 'ahora',
        tema: 'ventas',
        tono: 'atencion',
        icon: 'trending_down',
        titulo: 'Hoy vendes menos que un día normal',
        indicacion: 'Manda una oferta por WhatsApp a tus clientes.',
        dato: `Llevas ${fmtSolesCorto(Math.round(g.ganancia))} de ganancia; un día normal deja ${fmtSolesCorto(Math.round(g.promedioDia))}. Aún queda día para moverlo.`,
        cuando: 'Hoy',
        cifra: { monto: Math.round(g.ganancia), etiqueta: `ganados hoy · un día normal ${fmtSolesCorto(Math.round(g.promedioDia))}` },
        opciones: [{ label: 'Pregúntale a Zenity qué hacer', to: '/chat' }],
        prioridad: 60,
      })
    } else if (ratio >= 1.3) {
      lista.push({
        id: 'ventas-altas',
        momento: 'ahora',
        tema: 'ventas',
        tono: 'bien',
        icon: 'trending_up',
        titulo: 'Hoy es un buen día de ventas',
        indicacion: 'Revisa que no te falte lo que más sale.',
        dato: `Llevas ${fmtSolesCorto(Math.round(g.ganancia))} de ganancia, ${pct(ratio - 1)} más que un día normal.`,
        cuando: 'Hoy',
        cifra: { monto: Math.round(g.ganancia), etiqueta: 'ganados hoy' },
        opciones: [{ label: 'Ver mis ingresos', to: '/movimientos/ingresos' }],
        prioridad: 30,
      })
    }
  }

  /* Margen y gastos: comparar los dos últimos meses cerrados */
  const cerrados = e.resultados.filter((r) => !r.enCurso && r.ventas.total > 0)
  const [previo, ultimo] = cerrados.slice(-2)
  if (previo && ultimo && previo.margenBruto !== null && ultimo.margenBruto !== null) {
    const caida = previo.margenBruto - ultimo.margenBruto
    if (caida >= 0.03) {
      lista.push({
        id: 'margen',
        momento: 'oportunidad',
        tema: 'margen',
        tono: 'atencion',
        icon: 'percent',
        titulo: 'Ganas menos por cada venta',
        indicacion: 'Revisa tus precios y cuánto te cuesta comprar.',
        dato: `Antes, de cada S/ 100 que vendías te quedaban S/ ${Math.round(previo.margenBruto * 100)}; el mes pasado, S/ ${Math.round(ultimo.margenBruto * 100)}. Puede que haya subido lo que te cuesta la mercadería.`,
        cuando: 'Este mes',
        cifra: { texto: `S/ ${Math.round(ultimo.margenBruto * 100)}`, etiqueta: `de cada S/ 100 (antes S/ ${Math.round(previo.margenBruto * 100)})` },
        opciones: [{ label: 'Ver estado de resultados', to: `/resultados?mes=${ultimo.mes}` }],
        prioridad: 35,
      })
    }
    // El gasto operativo que más subió
    const antes = new Map(previo.gastosOperativos.lineas.map((l) => [l.id, l.monto]))
    const subida = ultimo.gastosOperativos.lineas
      .map((l) => ({ l, antes: antes.get(l.id) ?? 0 }))
      .filter((x) => x.antes > 0 && x.l.monto - x.antes >= 150 && x.l.monto / x.antes >= 1.2)
      .sort((x, y) => y.l.monto - y.antes - (x.l.monto - x.antes))[0]
    if (subida) {
      lista.push({
        id: 'gasto-sube',
        momento: 'oportunidad',
        tema: 'gastos',
        tono: 'atencion',
        icon: 'trending_up',
        titulo: `Gastaste más en ${subida.l.label.toLowerCase()}`,
        indicacion: 'Revisa si fue a propósito.',
        dato: `Pasó de ${fmtSolesCorto(Math.round(subida.antes))} a ${fmtSolesCorto(Math.round(subida.l.monto))} (${pct(subida.l.monto / subida.antes - 1)} más que el mes anterior).`,
        cuando: 'Este mes',
        cifra: { monto: Math.round(subida.l.monto - subida.antes), etiqueta: 'más que el mes anterior' },
        opciones: [{ label: 'Ver mis egresos', to: '/movimientos/egresos' }],
        prioridad: 32,
      })
    }
  }

  /* Dónde ganas y dónde pierdes (últimos 90 días) */
  const r = e.rentabilidad
  if (r?.mejorOperacion && r.operaciones.length > 1) {
    const m = r.mejorOperacion
    const comparar = r.mejorPor100
      ? ` Pero de cada S/ 100 vendidos, ${r.mejorPor100.frase} te deja S/ ${Math.round(r.mejorPor100.por100)} y ${m.frase}, S/ ${Math.round(m.por100)}.`
      : r.peorPor100
        ? ` Lo que menos te deja es ${r.peorPor100.frase}: S/ ${Math.round(r.peorPor100.por100)} de cada S/ 100.`
        : ''
    lista.push({
      id: 'mejor-operacion',
      momento: 'oportunidad',
      tema: 'operacion',
      tono: 'bien',
      icon: 'emoji_events',
      titulo: `Lo que más te deja: ${m.frase}`,
      indicacion: 'Empuja más este tipo de venta.',
      dato: `En los últimos 90 días te dejaron ${fmtSolesCorto(Math.round(m.utilidad))} de ganancia (${pct(m.participacion)} de tus ventas).${comparar}`,
      cuando: '90 días',
      cifra: { monto: Math.round(m.utilidad), etiqueta: 'de utilidad en 90 días' },
      opciones: [{ label: 'Ver dónde ganas y pierdes', to: '/rentabilidad?periodo=trimestre' }],
      prioridad: 38,
    })
  }
  if (r?.gastoQueMasPierde) {
    const g = r.gastoQueMasPierde
    const comoEvitar = g.id === 'comisiones' ? 'Pide Yape o transferencia en vez de tarjeta.' : 'Pide factura con tu RUC en cada compra.'
    lista.push({
      id: 'gasto-pierde',
      momento: 'oportunidad',
      tema: 'perdida',
      tono: 'atencion',
      icon: 'trending_down',
      titulo: `Pierdes plata en ${g.label.toLowerCase()}`,
      indicacion: comoEvitar,
      dato: `${g.motivoPerdida}. En 90 días perdiste ${fmtSolesCorto(Math.round(g.perdida))}.`,
      cuando: '90 días',
      cifra: { monto: Math.round(g.perdida), etiqueta: 'perdidos en 90 días' },
      opciones: [{ label: 'Ver dónde ganas y pierdes', to: '/rentabilidad?periodo=trimestre', efecto: `Recuperas hasta ${fmtSolesCorto(Math.round(g.perdida))} cada 3 meses` }],
      prioridad: 42,
    })
  } else if (r?.gastoQueMasPesa && r.gastoQueMasPesa.por100 >= 5) {
    const g = r.gastoQueMasPesa
    lista.push({
      id: 'gasto-pesa',
      momento: 'oportunidad',
      tema: 'perdida',
      tono: 'info',
      icon: 'donut_large',
      titulo: `Tu gasto más grande: ${g.label.toLowerCase()}`,
      indicacion: 'Si lo bajas un poco, ganas más.',
      dato: `Se lleva S/ ${Math.round(g.por100)} de cada S/ 100 que vendes (${fmtSolesCorto(Math.round(g.total))} en 90 días).`,
      cuando: '90 días',
      cifra: { texto: `S/ ${Math.round(g.por100)}`, etiqueta: 'de cada S/ 100 vendidos' },
      opciones: [{ label: 'Ver dónde ganas y pierdes', to: '/rentabilidad?periodo=trimestre' }],
      prioridad: 22,
    })
  }

  /* Lo que solo el dueño puede responder */
  if (e.cobrosPorConfirmar > 0) {
    lista.push({
      id: 'confirmar-cobros',
      momento: 'ahora',
      tema: 'confirmar',
      tono: 'info',
      icon: 'help',
      titulo: `¿Estos ${e.cobrosPorConfirmar === 1 ? 'pago es tuyo' : 'pagos son tuyos'}?`,
      indicacion: 'Dime si son tuyos: es un toque.',
      dato: `Encontré ${plural(e.cobrosPorConfirmar, 'pago', 'pagos')} que parecen de tus clientes, pero no puedo confirmarlos sola.`,
      cuando: 'Hoy',
      opciones: [{ label: 'Responder', to: '/cobrar' }],
      tuRespuesta: true,
      prioridad: 50,
    })
  }
  if (e.porRevisar > 0) {
    lista.push({
      id: 'revisar',
      momento: 'ahora',
      tema: 'revisar',
      tono: 'info',
      icon: 'fact_check',
      titulo: `Tengo dudas con ${plural(e.porRevisar, 'movimiento', 'movimientos')}`,
      indicacion: `Respóndeme en ${Math.max(1, Math.ceil((e.porRevisar * 10) / 60))} min.`,
      dato: 'Cada respuesta hace que tus números y mis avisos sean más exactos.',
      cuando: 'Hoy',
      opciones: [{ label: 'Revisar', to: '/revisar' }],
      tuRespuesta: true,
      prioridad: 48,
    })
  }
  if (e.configPendiente) {
    lista.push({
      id: 'configurar',
      momento: 'prevenir',
      tema: 'configurar',
      tono: 'info',
      icon: 'verified_user',
      titulo: 'Termina de configurar Zenity',
      indicacion: 'Son 2 pasos cortos.',
      dato: 'Autoriza qué datos leo y confirma los datos de tu negocio: así mis avisos son más exactos.',
      cuando: '2 pasos',
      opciones: [{ label: 'Terminar', to: '/bienvenida' }],
      tuRespuesta: true,
      prioridad: 20,
    })
  }

  return lista.sort((x, y) => y.prioridad - x.prioridad)
}

/** Agrupa por momento manteniendo el orden de prioridad. */
export function porMomento(lista: Consejo[]): Record<Momento, Consejo[]> {
  return {
    ahora: lista.filter((c) => c.momento === 'ahora'),
    prevenir: lista.filter((c) => c.momento === 'prevenir'),
    oportunidad: lista.filter((c) => c.momento === 'oportunidad'),
  }
}

/** Una frase con el estado del negocio para el saludo del consejero. */
export function resumenConsejero(lista: Consejo[]): string {
  const atencion = lista.filter((c) => c.tono === 'riesgo' || c.tono === 'atencion').length
  if (!atencion) return lista.length ? 'Todo en orden. Te dejo unas ideas.' : 'Todo en orden. Te aviso apenas vea algo.'
  return `${plural(atencion, 'cosa para atender', 'cosas para atender')}${lista.length > atencion ? ` y ${plural(lista.length - atencion, 'idea', 'ideas')}` : ''}.`
}
