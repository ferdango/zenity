import { useMemo } from 'react'
import { buildSire, type Regimen, type Sire } from '../data/sire'
import type { RegimenTributario } from '../domain/types'
import { useApp } from '../state/context'
import { useZen } from '../state/useZen'

/** El Nuevo RUS no lleva registros en SIRE: ahí se queda el régimen con el que se registró el RUC. */
const EN_SIRE: Partial<Record<RegimenTributario, Regimen>> = { GENERAL: 'general', RMT: 'rmt', RER: 'rer' }

/** SIRE del negocio activo (comprobantes, IGV y Renta de cada mes), con el régimen que confirmó el dueño. */
export function useSire(): Sire {
  const { business } = useApp()
  const { demo } = useZen()
  const elegido = demo.overrides[business.id]?.regimenTributario
  return useMemo(() => buildSire({ ...business, regimen: (elegido && EN_SIRE[elegido]) ?? business.regimen }), [business, elegido])
}
