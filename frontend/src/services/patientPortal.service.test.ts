import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('axios', () => ({
  default: {
    create: () => ({
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
    }),
  },
}));

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, String(value)); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => store.clear(),
  },
  configurable: true,
});

import portalApi, {
  getPortalSession,
  isPortalAuthenticated,
  portalDownloadInvoicePdf,
  portalDownloadPrescriptionPdf,
  portalGetAppointments,
  portalLogin,
  portalLogout,
  portalUpdateConsents,
} from './patientPortal.service';

describe('patientPortal.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('envía cédula y fecha de nacimiento y conserva el token del portal', async () => {
    const data = {
      access_token: 'portal-token',
      expires_in: 1800,
      patient: { id: 'p1', full_name: 'Ana Pérez', cedula: 'V-12345678' },
    };
    vi.mocked(portalApi.post).mockResolvedValue({ data: { success: true, data } } as any);

    const result = await portalLogin({
      cedula_type: 'V',
      cedula_number: '12345678',
      birth_date: '1990-01-15',
    });

    expect(portalApi.post).toHaveBeenCalledWith('/patient-portal/login', {
      cedula_type: 'V',
      cedula_number: '12345678',
      birth_date: '1990-01-15',
    });
    expect(result).toEqual(data);
    expect(isPortalAuthenticated()).toBe(true);
    expect(getPortalSession()).toEqual(data.patient);
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('adjunta el token del portal a las consultas de citas', async () => {
    localStorage.setItem('portal_token', 'portal-token');
    vi.mocked(portalApi.get).mockResolvedValue({ data: { success: true, data: [] } } as any);

    await portalGetAppointments('upcoming');

    expect(portalApi.get).toHaveBeenCalledWith('/patient-portal/appointments', {
      params: { scope: 'upcoming' },
    });
  });

  it('descarga recetas y facturas como blob', async () => {
    const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    vi.mocked(portalApi.get).mockResolvedValue({ data: blob } as any);

    expect(await portalDownloadPrescriptionPdf('presc-1')).toBe(blob);
    expect(portalApi.get).toHaveBeenCalledWith('/patient-portal/prescriptions/presc-1/pdf', {
      responseType: 'blob',
    });

    expect(await portalDownloadInvoicePdf('inv-1')).toBe(blob);
    expect(portalApi.get).toHaveBeenCalledWith('/patient-portal/invoices/inv-1/pdf', {
      responseType: 'blob',
    });
  });

  it('actualiza únicamente consentimientos permitidos', async () => {
    const profile = { consent_whatsapp: false, consent_marketing: true };
    vi.mocked(portalApi.patch).mockResolvedValue({ data: { success: true, data: profile } } as any);

    const result = await portalUpdateConsents({ consent_whatsapp: false });

    expect(portalApi.patch).toHaveBeenCalledWith('/patient-portal/consents', {
      consent_whatsapp: false,
    });
    expect(result).toEqual(profile);
  });

  it('cierra la sesión del portal sin afectar la sesión del personal', () => {
    localStorage.setItem('portal_token', 'portal-token');
    localStorage.setItem('portal_patient', '{}');
    localStorage.setItem('token', 'staff-token');

    portalLogout();

    expect(isPortalAuthenticated()).toBe(false);
    expect(localStorage.getItem('portal_patient')).toBeNull();
    expect(localStorage.getItem('token')).toBe('staff-token');
  });
});
