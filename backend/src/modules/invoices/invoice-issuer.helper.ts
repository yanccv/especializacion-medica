/**
 * Resuelve los datos del emisor (consultorio activo) para documentos de factura.
 */

export interface InvoiceIssuerContext {
  name?: string;
  rif?: string;
  address?: string;
  phone?: string;
  email?: string;
  establishment_code?: string | null;
  point_of_sale?: string | null;
}

export async function resolveInvoiceIssuer(req: { app: { locals: Record<string, any> } }): Promise<InvoiceIssuerContext | undefined> {
  const clinicService = req.app.locals.clinicService;
  if (!clinicService?.getActiveConfig) return undefined;
  try {
    const clinic = await clinicService.getActiveConfig();
    if (!clinic?.config) return undefined;
    return {
      name: clinic.config.name,
      rif: clinic.config.rif,
      address: [clinic.config.address, clinic.config.city, clinic.config.state]
        .filter(Boolean)
        .join(', '),
      phone: clinic.config.phone,
      email: clinic.config.email,
      establishment_code: clinic.config.establishment_code,
      point_of_sale: clinic.config.point_of_sale,
    };
  } catch {
    return undefined;
  }
}
