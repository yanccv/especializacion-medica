import { formatCurrency } from '@/lib/utils';
import { InvoiceDisplayAmount, formatDisplayRate } from './invoiceDisplay';

interface Props {
  amounts?: InvoiceDisplayAmount[];
  excludeCurrency?: string;
  invoiceCurrency: string;
  compact?: boolean;
}

/** Muestra el monto equivalente en las monedas configuradas para la factura física. */
export function DisplayAmounts({ amounts = [], excludeCurrency, invoiceCurrency, compact = false }: Props) {
  const secondary = amounts.filter((a) => a.currency !== excludeCurrency);
  if (secondary.length === 0) return null;

  return (
    <div className={compact ? 'mt-1 space-y-0.5' : 'mt-2 space-y-1 border-t border-gray-100 pt-2'}>
      {secondary.map((entry) => (
        <div
          key={entry.currency}
          className={compact ? 'text-[11px] text-muted-foreground' : 'flex items-center justify-between gap-2 text-xs text-muted-foreground'}
        >
          {compact ? (
            <span>
              {entry.amount === null
                ? `${entry.currency}: tasa no configurada`
                : `≈ ${formatCurrency(entry.amount, entry.currency)}`}
            </span>
          ) : (
            <>
              <span>
                {entry.amount === null
                  ? `${entry.currency}: tasa no configurada`
                  : `${formatCurrency(entry.amount, entry.currency)}`}
              </span>
              {entry.rate !== null && (
                <span className="text-[10px]">{formatDisplayRate(entry.rate, invoiceCurrency, entry.currency)}</span>
              )}
            </>
          )}
        </div>
      ))}
    </div>
  );
}
