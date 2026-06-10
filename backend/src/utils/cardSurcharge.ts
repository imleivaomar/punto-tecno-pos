import { CardType } from '@prisma/client';

/**
 * Calcula el porcentaje de recargo según tipo de tarjeta y cantidad de cuotas.
 *
 * Reglas del negocio:
 * - 1 cuota: sin recargo en cualquier tarjeta.
 * - Tarjeta Naranja: solo admite 1 (sin interés), 3 cuotas (20% recargo) y 6 cuotas (30% recargo).
 * - Tarjeta Premier: 1, 3 y 6 cuotas sin interés.
 * - Tarjeta Bancarizada / Común: se aplica 20% en 3 cuotas y 30% en 6 cuotas (mismo
 *   esquema general salvo Premier que no tiene recargo).
 */
export function getCardSurchargePercent(cardType: CardType, installments: number): number {
  if (!installments || installments <= 1) return 0;

  if (cardType === 'PREMIER') {
    // 1, 3 y 6 cuotas sin interés
    return 0;
  }

  if (cardType === 'NARANJA') {
    if (installments === 3) return 20;
    if (installments >= 6) return 30;
    return 0;
  }

  // BANCARIZADA y COMUN
  if (installments === 3) return 20;
  if (installments === 6) return 30;
  if (installments > 6) return 30;
  return 0;
}
