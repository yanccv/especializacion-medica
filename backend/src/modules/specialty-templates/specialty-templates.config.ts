/**
 * Normalización pura de los campos JSONB de una plantilla base
 * Medical-System — Consultorio Médico Especializado (Venezuela)
 */

import { TemplateField, TemplateFieldType } from './specialty-templates.types';

const VALID_TYPES: TemplateFieldType[] = [
  'text',
  'textarea',
  'number',
  'select',
  'date',
  'checkbox',
];

export function normalizeTemplateFields(raw: any): TemplateField[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .filter((item) => item && typeof item === 'object' && item.name)
    .map((item, index) => {
      const name = String(item.name);
      const type: TemplateFieldType = VALID_TYPES.includes(item.type)
        ? item.type
        : 'text';
      return {
        id: item.id ? String(item.id) : name,
        name,
        label: item.label ? String(item.label) : name,
        type,
        required: item.required === true,
        options: Array.isArray(item.options) ? item.options.map(String) : [],
        order: typeof item.order === 'number' ? item.order : index + 1,
        visible: item.visible !== false,
      };
    })
    .sort((a, b) => a.order - b.order);
}
