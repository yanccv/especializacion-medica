import { IInvoiceSeriesRepository } from './invoice-series.repository.interface';
import { CreateInvoiceSeriesInput, InvoiceSeriesListResult, UpdateInvoiceSeriesInput } from './invoice-series.types';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class InvoiceSeriesService {
  constructor(private readonly repo: IInvoiceSeriesRepository) {}

  async list(clinicConfigId?: string): Promise<InvoiceSeriesListResult> {
    if (clinicConfigId && !UUID_REGEX.test(clinicConfigId)) throw new Error('ID de consultorio inválido');
    return this.repo.list(clinicConfigId);
  }

  async create(input: CreateInvoiceSeriesInput) {
    const code = (input.series_code || '').trim().toUpperCase();
    if (!code || code.length > 10) return { series: null, error: 'El código de serie es requerido (máx. 10 caracteres)' };
    if (input.clinic_config_id && !UUID_REGEX.test(input.clinic_config_id)) return { series: null, error: 'ID de consultorio inválido' };
    if (input.establishment_code && input.establishment_code.length > 20) return { series: null, error: 'Código de establecimiento demasiado largo' };
    if (input.point_of_sale && input.point_of_sale.length > 20) return { series: null, error: 'Punto de emisión demasiado largo' };
    if (input.last_number !== undefined && (!Number.isInteger(input.last_number) || input.last_number < 0)) {
      return { series: null, error: 'El último número debe ser un entero no negativo' };
    }
    if (await this.repo.findByCode(code, input.clinic_config_id ?? null)) {
      return { series: null, error: `La serie ${code} ya existe para este consultorio` };
    }
    const series = await this.repo.create({ ...input, series_code: code });
    return { series };
  }

  async update(id: string, input: UpdateInvoiceSeriesInput) {
    if (!UUID_REGEX.test(id || '')) return { series: null, error: 'ID de serie inválido' };
    const series = await this.repo.update(id, input);
    if (!series) return { series: null, error: 'Serie no encontrada' };
    return { series };
  }
}
