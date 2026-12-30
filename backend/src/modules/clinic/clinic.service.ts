/**
 * Servicio de configuración del consultorio — Lógica de negocio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 * 
 * Principio SRP: Solo maneja las reglas de negocio de clinic_config.
 * Principio DIP: Depende de IClinicConfigRepository (abstracción), no de la implementación concreta.
 * Principio OCP: Se puede extender con nuevas reglas de validación sin modificar el código existente.
 */

import { IClinicConfigRepository } from './clinic.repository.interface';
import { ClinicCurrency, normalizeInvoiceCurrencies } from './clinic-currency-config';
import {
  CreateClinicConfigInput,
  UpdateClinicConfigInput,
  ClinicConfigResult,
} from './clinic.types';

export class ClinicConfigService {
  constructor(private readonly repository: IClinicConfigRepository) {}

  /**
   * Obtiene la configuración activa del consultorio
   */
  async getActiveConfig(): Promise<ClinicConfigResult> {
    try {
      const config = await this.repository.findActive();
      if (!config) {
        return { config: null, error: 'No hay configuración de consultorio activa' };
      }
      return { config };
    } catch (error: any) {
      return { config: null, error: error.message };
    }
  }

  /**
   * Obtiene una configuración por su ID
   */
  async getConfigById(id: string): Promise<ClinicConfigResult> {
    try {
      const config = await this.repository.findById(id);
      if (!config) {
        return { config: null, error: 'Configuración de consultorio no encontrada' };
      }
      return { config };
    } catch (error: any) {
      return { config: null, error: error.message };
    }
  }

  /**
   * Crea una nueva configuración de consultorio
   * Valida que el RIF no esté duplicado y que los datos sean correctos
   */
  async createConfig(input: CreateClinicConfigInput): Promise<ClinicConfigResult> {
    // Validar campos requeridos
    if (!input.name || input.name.trim().length === 0) {
      return { config: null, error: 'El nombre del consultorio es requerido' };
    }

    if (!input.rif || input.rif.trim().length === 0) {
      return { config: null, error: 'El RIF es requerido' };
    }

    if (!input.address || input.address.trim().length === 0) {
      return { config: null, error: 'La dirección es requerida' };
    }

    // Validar que el RIF no exista ya
    const rifExists = await this.repository.rifExists(input.rif.trim());
    if (rifExists) {
      return { config: null, error: 'El RIF ya está registrado en otro consultorio' };
    }

    // Validar moneda
    const validCurrencies: ('VES' | 'USD' | 'COP')[] = ['VES', 'USD', 'COP'];
    const currency = input.currency ?? 'VES';
    if (!validCurrencies.includes(currency)) {
      return { config: null, error: 'Moneda no válida. Use VES, USD o COP' };
    }

    // Validar tasa de IVA
    const taxRate = input.tax_rate ?? 16.00;
    if (taxRate < 0 || taxRate > 100) {
      return { config: null, error: 'La tasa de IVA debe estar entre 0 y 100' };
    }

    // Validar arancel
    if (input.consultation_fee < 0) {
      return { config: null, error: 'El arancel no puede ser negativo' };
    }

    let invoiceCurrencies: ClinicCurrency[];
    try {
      invoiceCurrencies = normalizeInvoiceCurrencies(input.invoice_currencies, currency);
    } catch (error: any) {
      return { config: null, error: error.message };
    }

    try {
      const config = await this.repository.create({
        ...input,
        name: input.name.trim(),
        rif: input.rif.trim().toUpperCase(),
        address: input.address.trim(),
        currency,
        invoice_currencies: invoiceCurrencies,
        tax_rate: taxRate,
      });
      return { config };
    } catch (error: any) {
      return { config: null, error: error.message };
    }
  }

  /**
   * Actualiza la configuración de un consultorio
   */
  async updateConfig(
    id: string,
    input: UpdateClinicConfigInput
  ): Promise<ClinicConfigResult> {
    // Verificar que el consultorio exista
    const existing = await this.repository.findById(id);
    if (!existing) {
      return { config: null, error: 'Configuración de consultorio no encontrada' };
    }

    // Si se cambia el RIF, validar que no exista ya
    if (input.rif !== undefined && input.rif !== existing.rif) {
      const rifExists = await this.repository.rifExists(input.rif.trim(), id);
      if (rifExists) {
        return { config: null, error: 'El RIF ya está registrado en otro consultorio' };
      }
    }

    // Validar moneda si se proporciona
    if (input.currency !== undefined) {
      const validCurrencies: ('VES' | 'USD' | 'COP')[] = ['VES', 'USD', 'COP'];
      if (!validCurrencies.includes(input.currency)) {
        return { config: null, error: 'Moneda no válida. Use VES, USD o COP' };
      }
    }

    // Validar tasa de IVA si se proporciona
    if (input.tax_rate !== undefined) {
      if (input.tax_rate < 0 || input.tax_rate > 100) {
        return { config: null, error: 'La tasa de IVA debe estar entre 0 y 100' };
      }
    }

    // Validar arancel si se proporciona
    if (input.consultation_fee !== undefined && input.consultation_fee < 0) {
      return { config: null, error: 'El arancel no puede ser negativo' };
    }

    const effectiveCurrency = (input.currency ?? existing.currency) as ClinicCurrency;
    let invoiceCurrencies: ClinicCurrency[] | undefined;
    try {
      invoiceCurrencies = normalizeInvoiceCurrencies(
        input.invoice_currencies ?? existing.invoice_currencies,
        effectiveCurrency
      );
    } catch (error: any) {
      return { config: null, error: error.message };
    }

    try {
      const config = await this.repository.update(id, {
        ...input,
        invoice_currencies: invoiceCurrencies,
        rif: input.rif?.trim().toUpperCase(),
        name: input.name?.trim(),
        address: input.address?.trim(),
      });
      if (!config) {
        return { config: null, error: 'No se pudo actualizar la configuración' };
      }
      return { config };
    } catch (error: any) {
      return { config: null, error: error.message };
    }
  }

  /**
   * Desactiva una configuración de consultorio
   */
  async deactivateConfig(id: string): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.repository.findById(id);
      if (!existing) {
        return { success: false, error: 'Configuración de consultorio no encontrada' };
      }

      const deactivated = await this.repository.deactivate(id);
      if (!deactivated) {
        return { success: false, error: 'No se pudo desactivar la configuración' };
      }

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }
}