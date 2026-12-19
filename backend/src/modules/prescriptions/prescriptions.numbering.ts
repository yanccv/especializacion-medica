/**
 * Numeración especial de recetas controladas.
 * La serie se deriva del tipo de receta: E (estupefacientes) o P (psicotrópicos).
 * El consecutivo se asigna en base de datos por año, dentro de la misma
 * transacción que crea la receta, para no dejar huecos si la operación falla.
 */

export type ControlledSeries = 'E' | 'P';

export function controlledSeriesForType(code: string): ControlledSeries | null {
  switch ((code || '').trim().toUpperCase()) {
    case 'NARCOTIC':
      return 'E';
    case 'PSYCHOTROPIC':
      return 'P';
    default:
      return null;
  }
}

export function formatControlledPrescriptionNumber(
  series: ControlledSeries,
  year: number,
  sequence: number
): string {
  return `RX-${series}-${year}-${String(sequence).padStart(6, '0')}`;
}
