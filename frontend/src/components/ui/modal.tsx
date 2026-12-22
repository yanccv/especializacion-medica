import * as React from 'react';
import { cn } from '@/lib/utils';

interface ModalActionsProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Alinea a la derecha en desktop y apila en móvil (por defecto). */
  align?: 'end' | 'between';
}

/**
 * Pie de acciones para modales/diálogos.
 * Base reutilizable: en móvil apila (acción principal arriba), en desktop alinea en fila.
 */
export function ModalActions({ align = 'end', className, ...props }: ModalActionsProps) {
  return (
    <div
      className={cn(
        'flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center',
        align === 'end' ? 'sm:justify-end' : 'sm:justify-between',
        className
      )}
      {...props}
    />
  );
}

/** Clases base para botones dentro de modales (tamaño táctil + ancho responsive). */
export const modalButtonClass = 'min-h-11 w-full sm:w-auto sm:min-w-36';
export const modalButtonDangerClass = 'min-h-11 w-full sm:w-auto sm:min-w-36';
