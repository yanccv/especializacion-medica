import { MedicalServicesManager } from '@/pages/settings/MedicalServicesManager';

export function ServicesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Servicios médicos</h1>
        <p className="text-sm text-muted-foreground">
          Catálogo de servicios por médico titular. Solo los médicos titulares pueden tener servicios asociados.
        </p>
      </div>
      <MedicalServicesManager />
    </div>
  );
}
