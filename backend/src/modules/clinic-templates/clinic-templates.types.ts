/**
 * Tipos de plantillas personalizadas del consultorio
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { TemplateField } from '../specialty-templates/specialty-templates.types';

export interface ClinicConsultationTemplate {
  id: string;
  clinic_config_id: string;
  specialty_id: string | null;
  base_template_id: string | null;
  template_name: string;
  fields: TemplateField[];
  is_active: boolean;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateClinicTemplateInput {
  clinic_config_id: string;
  specialty_id?: string;
  base_template_id?: string;
  template_name: string;
  fields: any[];
  created_by?: string;
  is_active?: boolean;
}

export interface UpdateClinicTemplateInput {
  specialty_id?: string;
  template_name?: string;
  fields?: any[];
}
