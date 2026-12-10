import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency: 'VES' | 'USD' | 'COP' = 'VES'): string {
  const symbols: Record<string, string> = {
    VES: 'Bs.',
    USD: '$',
    COP: '$',
  };
  return `${symbols[currency]} ${amount.toLocaleString('es-VE', { minimumFractionDigits: 2 })}`;
}

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('es-VE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function formatDateTime(dateString: string): string {
  return new Date(dateString).toLocaleString('es-VE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCedula(cedulaType: string, cedulaNumber: string): string {
  return `${cedulaType}-${cedulaNumber}`;
}