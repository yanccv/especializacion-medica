import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from './api';
import { invoicesService } from './invoices.service';

vi.mock('./api', () => ({
  default: { get: vi.fn() },
}));

describe('invoicesService.downloadPdf', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('solicita el PDF con responseType blob y devuelve el archivo', async () => {
    const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    vi.mocked(api.get).mockResolvedValue({ data: blob } as any);

    const result = await invoicesService.downloadPdf('invoice-1');

    expect(api.get).toHaveBeenCalledWith('/invoices/invoice-1/pdf', { responseType: 'blob' });
    expect(result).toBe(blob);
  });
});
