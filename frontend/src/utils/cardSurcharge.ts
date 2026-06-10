import { CardType } from '../types';

/**
 * Replica la lógica del backend (src/utils/cardSurcharge.ts) para mostrar
 * una vista previa del recargo antes de confirmar el cobro.
 */
export function getCardSurchargePercent(cardType: CardType, installments: number): number {
  if (!installments || installments <= 1) return 0;

  if (cardType === 'PREMIER') return 0; // 1, 3 y 6 cuotas sin interés

  if (cardType === 'NARANJA') {
    if (installments === 3 || installments === 6) return 20;
    if (installments > 6) return 30;
    return 0;
  }

  // BANCARIZADA y COMUN
  if (installments === 3) return 20;
  if (installments >= 6) return 30;
  return 0;
}

export const CARD_TYPE_LABELS: Record<CardType, string> = {
  BANCARIZADA: 'Tarjeta Bancarizada',
  PREMIER: 'Tarjeta Premier',
  NARANJA: 'Tarjeta Naranja',
  COMUN: 'Tarjeta Común',
};

export const INSTALLMENT_OPTIONS: Record<CardType, number[]> = {
  BANCARIZADA: [1, 3, 6],
  PREMIER: [1, 3, 6],
  NARANJA: [1, 3, 6, 12],
  COMUN: [1, 3, 6],
};
