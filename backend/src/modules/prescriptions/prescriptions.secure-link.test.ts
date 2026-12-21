import { createPrescriptionAccessToken, verifyPrescriptionAccessToken } from './prescriptions.secure-link';

describe('prescription secure link', () => {
  const secret = 'test-secret-1234567890';

  it('crea y verifica un token válido', () => {
    const token = createPrescriptionAccessToken('rx-1', secret, 60_000, 1_700_000_000_000);
    const result = verifyPrescriptionAccessToken(token, secret, 1_700_000_030_000);
    expect(result).toEqual({ prescriptionId: 'rx-1' });
  });

  it('rechaza token expirado', () => {
    const token = createPrescriptionAccessToken('rx-1', secret, 1_000, 1_700_000_000_000);
    const result = verifyPrescriptionAccessToken(token, secret, 1_700_000_002_000);
    expect(result).toBeNull();
  });

  it('rechaza token manipulado', () => {
    const token = createPrescriptionAccessToken('rx-1', secret, 60_000, 1_700_000_000_000);
    const bad = token.slice(0, -2) + 'aa';
    expect(verifyPrescriptionAccessToken(bad, secret, 1_700_000_000_000)).toBeNull();
  });

  it('rechaza token malformado', () => {
    expect(verifyPrescriptionAccessToken('nope', secret, 0)).toBeNull();
  });
});
