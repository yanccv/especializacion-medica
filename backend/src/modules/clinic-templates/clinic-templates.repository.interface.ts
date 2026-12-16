/**
 * Interfaz del repositorio de plantillas personalizadas
 *
 * Principio DIP: el servicio depende de esta abstracción.
 * Principio ISP: solo métodos del dominio de plantillas del consultorio.
 */

import {
  ClinicConsultationTemplate,
  CreateClinicTemplateInput,
  UpdateClinicTemplateInput,
} from './clinic-templates.types';

export interface IClinicTemplateRepository {
  listByClinic(clinicConfigId: string): Promise<ClinicConsultationTemplate[]>;
  findById(id: string): Promise<ClinicConsultationTemplate | null>;
  create(input: CreateClinicTemplateInput): Promise<ClinicConsultationTemplate>;
  update(
    id: string,
    input: UpdateClinicTemplateInput
  ): Promise<ClinicConsultationTemplate | null>;
  activate(id: string, clinicConfigId: string): Promise<void>;
  hasActive(clinicConfigId: string): Promise<boolean>;
  countUsages(id: string): Promise<number>;
  remove(id: string): Promise<void>;
}
