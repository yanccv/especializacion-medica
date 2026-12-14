/**
 * Tipos de las plantillas BASE del sistema por especialidad
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

export type TemplateFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'date'
  | 'checkbox';

export interface TemplateField {
  id: string;
  name: string;
  label: string;
  type: TemplateFieldType;
  required: boolean;
  options: string[];
  order: number;
  visible: boolean;
}

export interface SpecialtyTemplate {
  id: string;
  specialty_id: string;
  template_name: string;
  fields: TemplateField[];
  is_system: boolean;
  created_at: Date;
}
