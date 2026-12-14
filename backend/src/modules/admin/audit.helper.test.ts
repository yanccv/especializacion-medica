import { recordAudit } from './audit.helper';

function makeReq(adminService?: any) {
  return {
    ip: '127.0.0.1',
    user: { id: 'user-1' },
    app: { locals: { adminService } },
  } as any;
}

describe('recordAudit', () => {
  it('debería registrar un log con el usuario, acción y recurso', async () => {
    const createAuditLog = jest.fn().mockResolvedValue({ log: { id: 'a1' } });
    const req = makeReq({ createAuditLog });

    await recordAudit(req, {
      action: 'CREATE',
      tableName: 'patients',
      recordId: 'p-1',
      newValues: { full_name: 'Juan Pérez' },
    });

    expect(createAuditLog).toHaveBeenCalledWith(
      'user-1',
      'CREATE',
      'patients',
      'p-1',
      undefined,
      { full_name: 'Juan Pérez' },
      '127.0.0.1'
    );
  });

  it('no debería lanzar error si el servicio de auditoría falla', async () => {
    const createAuditLog = jest.fn().mockRejectedValue(new Error('db down'));
    const req = makeReq({ createAuditLog });

    await expect(
      recordAudit(req, { action: 'LOGIN', tableName: 'users' })
    ).resolves.toBeUndefined();
  });

  it('no debería hacer nada si no hay adminService', async () => {
    const req = makeReq(undefined);
    await expect(
      recordAudit(req, { action: 'LOGIN', tableName: 'users' })
    ).resolves.toBeUndefined();
  });
});
