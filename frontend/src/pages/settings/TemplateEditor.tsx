import { useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  clinicTemplatesService,
  ClinicConsultationTemplate,
  TemplateField,
  TemplateFieldType,
} from '@/services/clinic-templates.service';
import { specialtiesService, Specialty, BaseTemplate } from '@/services/specialties.service';

type DraftField = TemplateField & { optionsText: string };

const FIELD_TYPES: { value: TemplateFieldType; label: string }[] = [
  { value: 'text', label: 'Texto corto' },
  { value: 'textarea', label: 'Texto largo' },
  { value: 'number', label: 'Número' },
  { value: 'select', label: 'Selección' },
  { value: 'date', label: 'Fecha' },
  { value: 'checkbox', label: 'Sí/No' },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'campo';
}

function toDraft(field: TemplateField, index: number): DraftField {
  return {
    ...field,
    options: Array.isArray(field.options) ? field.options : [],
    optionsText: Array.isArray(field.options) ? field.options.join(', ') : '',
    order: index,
    visible: field.visible !== false,
    required: field.required === true,
  };
}

function fromDraft(fields: DraftField[]): TemplateField[] {
  return fields.map((f, index) => ({
    id: f.id || `f_${index + 1}`,
    name: f.name.trim() || slugify(f.label),
    label: f.label.trim(),
    type: f.type,
    required: f.required,
    options:
      f.type === 'select'
        ? f.optionsText
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        : [],
    order: index,
    visible: f.visible,
  }));
}

function emptyField(index: number): DraftField {
  return {
    id: `new_${Date.now()}_${index}`,
    name: '',
    label: '',
    type: 'text',
    required: false,
    options: [],
    optionsText: '',
    order: index,
    visible: true,
  };
}

export function TemplateEditor() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [templates, setTemplates] = useState<ClinicConsultationTemplate[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [baseTemplates, setBaseTemplates] = useState<BaseTemplate[]>([]);

  const [selectedId, setSelectedId] = useState<string>('new');
  const [templateName, setTemplateName] = useState('');
  const [specialtyId, setSpecialtyId] = useState('');
  const [baseTemplateId, setBaseTemplateId] = useState('');
  const [fields, setFields] = useState<DraftField[]>([]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedId) ?? null,
    [templates, selectedId]
  );

  async function load() {
    try {
      setLoading(true);
      const [tpls, specs] = await Promise.all([
        clinicTemplatesService.list(),
        specialtiesService.list(),
      ]);
      setTemplates(tpls);
      setSpecialties(specs);
      if (tpls.length > 0) {
        selectTemplate(tpls.find((t) => t.is_active) ?? tpls[0], tpls);
      } else {
        startNew();
      }
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudieron cargar las plantillas', 'destructive');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    async function loadBases() {
      if (!specialtyId) {
        setBaseTemplates([]);
        return;
      }
      try {
        const bases = await specialtiesService.listBaseTemplates(specialtyId);
        setBaseTemplates(bases);
      } catch {
        setBaseTemplates([]);
      }
    }
    loadBases();
  }, [specialtyId]);

  function startNew() {
    setSelectedId('new');
    setTemplateName('');
    setSpecialtyId('');
    setBaseTemplateId('');
    setFields([emptyField(0)]);
  }

  function selectTemplate(template: ClinicConsultationTemplate, list = templates) {
    setSelectedId(template.id);
    setTemplateName(template.template_name);
    setSpecialtyId(template.specialty_id || '');
    setBaseTemplateId(template.base_template_id || '');
    const sorted = (template.fields ?? []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    setFields(sorted.length ? sorted.map(toDraft) : [emptyField(0)]);
    // keep list reference for callers that pass fresh list
    if (list !== templates) setTemplates(list);
  }

  function loadFromBase(id: string) {
    setBaseTemplateId(id);
    const base = baseTemplates.find((b) => b.id === id);
    if (!base) return;
    const sorted = (base.fields ?? []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    setFields(sorted.map((f, i) => toDraft({ ...f, id: f.id || `f_${i + 1}` }, i)));
    if (!templateName) setTemplateName(base.template_name);
  }

  function updateField(index: number, patch: Partial<DraftField>) {
    setFields((prev) => prev.map((f, i) => {
      if (i !== index) return f;
      const next = { ...f, ...patch };
      if (patch.label !== undefined && (!f.name || f.name === slugify(f.label))) {
        next.name = slugify(patch.label);
      }
      return next;
    }));
  }

  function moveField(index: number, dir: -1 | 1) {
    setFields((prev) => {
      const next = prev.slice();
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next.map((f, i) => ({ ...f, order: i }));
    });
  }

  function removeField(index: number) {
    setFields((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return (next.length ? next : [emptyField(0)]).map((f, i) => ({ ...f, order: i }));
    });
  }

  function addField() {
    setFields((prev) => [...prev, emptyField(prev.length)]);
  }

  async function handleSave() {
    if (!templateName.trim()) {
      toast('Error', 'El nombre de la plantilla es obligatorio', 'destructive');
      return;
    }
    const cleaned = fromDraft(fields).filter((f) => f.label.trim().length > 0);
    if (cleaned.length === 0) {
      toast('Error', 'Agrega al menos un campo con etiqueta', 'destructive');
      return;
    }
    const names = new Set<string>();
    for (const f of cleaned) {
      if (names.has(f.name)) {
        toast('Error', `El nombre interno "${f.name}" está repetido`, 'destructive');
        return;
      }
      names.add(f.name);
      if (f.type === 'select' && f.options.length === 0) {
        toast('Error', `El campo "${f.label}" (selección) necesita opciones`, 'destructive');
        return;
      }
    }

    try {
      setSaving(true);
      if (selectedId === 'new') {
        const created = await clinicTemplatesService.create({
          template_name: templateName.trim(),
          specialty_id: specialtyId || undefined,
          base_template_id: baseTemplateId || undefined,
          fields: cleaned,
        });
        toast('Éxito', 'Plantilla creada', 'success');
        const tpls = await clinicTemplatesService.list();
        setTemplates(tpls);
        const fresh = tpls.find((t) => t.id === created.id);
        if (fresh) selectTemplate(fresh, tpls);
        else setSelectedId(created.id);
      } else {
        const updated = await clinicTemplatesService.update(selectedId, {
          template_name: templateName.trim(),
          specialty_id: specialtyId || undefined,
          fields: cleaned,
        });
        toast('Éxito', 'Plantilla actualizada', 'success');
        const tpls = await clinicTemplatesService.list();
        setTemplates(tpls);
        const fresh = tpls.find((t) => t.id === updated.id) || tpls.find((t) => t.id === selectedId);
        if (fresh) selectTemplate(fresh, tpls);
      }
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo guardar la plantilla', 'destructive');
    } finally {
      setSaving(false);
    }
  }

  async function handleActivate() {
    if (selectedId === 'new') return;
    try {
      await clinicTemplatesService.activate(selectedId);
      toast('Éxito', 'Plantilla activada', 'success');
      await load();
      setSelectedId(selectedId);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo activar', 'destructive');
    }
  }

  async function handleDelete() {
    if (selectedId === 'new') return;
    if (!confirm('¿Eliminar esta plantilla? Solo es posible si no está en uso.')) return;
    try {
      await clinicTemplatesService.remove(selectedId);
      toast('Éxito', 'Plantilla eliminada', 'success');
      await load();
      startNew();
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo eliminar', 'destructive');
    }
  }

  if (loading) {
    return <div className="text-sm text-muted-foreground">Cargando plantillas...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plantillas de consulta (personalizables)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2 md:col-span-1">
            <label htmlFor="tpl-select" className="text-sm font-medium">Plantilla</label>
            <Select
              id="tpl-select"
              value={selectedId}
              onChange={(e) => {
                const id = e.target.value;
                if (id === 'new') startNew();
                else {
                  const t = templates.find((x) => x.id === id);
                  if (t) selectTemplate(t);
                }
              }}
            >
              <option value="new">+ Nueva plantilla</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.template_name}{t.is_active ? ' (activa)' : ''}
                </option>
              ))}
            </Select>
            {selectedTemplate?.is_active && <Badge variant="success" size="sm">Activa</Badge>}
          </div>

          <div className="space-y-2">
            <label htmlFor="tpl-name" className="text-sm font-medium">Nombre *</label>
            <Input id="tpl-name" value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder="Ej. Control pediátrico" />
          </div>

          <div className="space-y-2">
            <label htmlFor="tpl-specialty" className="text-sm font-medium">Especialidad</label>
            <Select id="tpl-specialty" value={specialtyId} onChange={(e) => { setSpecialtyId(e.target.value); setBaseTemplateId(''); }}>
              <option value="">(sin especialidad)</option>
              {specialties.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="space-y-2 md:col-span-2">
            <label htmlFor="tpl-base" className="text-sm font-medium">Cargar campos desde plantilla base</label>
            <Select id="tpl-base" value={baseTemplateId} onChange={(e) => loadFromBase(e.target.value)} disabled={!specialtyId}>
              <option value="">{specialtyId ? 'Seleccionar plantilla base' : 'Elige una especialidad primero'}</option>
              {baseTemplates.map((b) => (
                <option key={b.id} value={b.id}>{b.template_name}</option>
              ))}
            </Select>
          </div>
          <div className="text-sm text-muted-foreground">
            Puedes cargar una base y luego ajustar los campos.
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Campos</h3>
            <Button type="button" variant="outline" size="sm" onClick={addField}>Agregar campo</Button>
          </div>

          {fields.map((field, index) => (
            <div key={field.id || index} className="border rounded-md p-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-3 space-y-1">
                <label className="text-xs font-medium" htmlFor={`f-label-${index}`}>Etiqueta</label>
                <Input id={`f-label-${index}`} value={field.label} onChange={(e) => updateField(index, { label: e.target.value })} placeholder="Etiqueta visible" />
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-xs font-medium" htmlFor={`f-name-${index}`}>Nombre interno</label>
                <Input id={`f-name-${index}`} value={field.name} onChange={(e) => updateField(index, { name: e.target.value })} placeholder="snake_case" />
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="text-xs font-medium" htmlFor={`f-type-${index}`}>Tipo</label>
                <Select id={`f-type-${index}`} value={field.type} onChange={(e) => updateField(index, { type: e.target.value as TemplateFieldType })}>
                  {FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
              </div>
              <div className="md:col-span-3 space-y-1">
                <label className="text-xs font-medium" htmlFor={`f-opt-${index}`}>Opciones (select, separadas por coma)</label>
                <Input id={`f-opt-${index}`} value={field.optionsText} onChange={(e) => updateField(index, { optionsText: e.target.value })} disabled={field.type !== 'select'} placeholder="opción1, opción2" />
              </div>
              <div className="md:col-span-2 flex flex-wrap gap-3 items-center">
                <label className="flex items-center gap-1 text-xs">
                  <input type="checkbox" checked={field.required} onChange={(e) => updateField(index, { required: e.target.checked })} /> Obligatorio
                </label>
                <label className="flex items-center gap-1 text-xs">
                  <input type="checkbox" checked={field.visible} onChange={(e) => updateField(index, { visible: e.target.checked })} /> Visible
                </label>
              </div>
              <div className="md:col-span-12 flex gap-2 justify-end">
                <Button type="button" variant="outline" size="sm" onClick={() => moveField(index, -1)} disabled={index === 0}>Subir</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => moveField(index, 1)} disabled={index === fields.length - 1}>Bajar</Button>
                <Button type="button" variant="destructive" size="sm" onClick={() => removeField(index)}>Quitar</Button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 justify-end">
          {selectedId !== 'new' && (
            <>
              <Button type="button" variant="outline" onClick={handleActivate} disabled={saving || selectedTemplate?.is_active}>
                Activar
              </Button>
              <Button type="button" variant="destructive" onClick={handleDelete} disabled={saving}>
                Eliminar
              </Button>
            </>
          )}
          <Button type="button" onClick={handleSave} disabled={saving}>
            {saving ? 'Guardando...' : selectedId === 'new' ? 'Crear plantilla' : 'Guardar cambios'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
