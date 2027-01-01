import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { specialtiesService } from '@/services/specialties.service';
import { reminderTemplatesService } from '@/services/reminderTemplates.service';
import {
  REMINDER_STAGES,
  REMINDER_VARIABLES,
  ReminderStageKey,
  ReminderTemplate,
  previewReminderBody,
} from './reminderTemplates.helpers';

export function ReminderTemplatesManager() {
  const [specialties, setSpecialties] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [specialtyId, setSpecialtyId] = useState('');
  const [templates, setTemplates] = useState<Record<string, ReminderTemplate>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingStage, setSavingStage] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    void (async () => {
      try {
        const list = await specialtiesService.list();
        setSpecialties(list);
        if (list.length > 0) setSpecialtyId(list[0].id);
      } catch (error: any) {
        toast('Error', error.response?.data?.error || 'No se pudieron cargar las especialidades', 'destructive');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!specialtyId) return;
    void (async () => {
      try {
        const list = await reminderTemplatesService.list(specialtyId);
        const byStage: Record<string, ReminderTemplate> = {};
        const bodyByStage: Record<string, string> = {};
        for (const stage of REMINDER_STAGES) {
          const found = list.find((t) => t.reminder_stage === stage.key && t.channel === 'whatsapp');
          if (found) {
            byStage[stage.key] = found;
            bodyByStage[stage.key] = found.body_template;
          }
        }
        setTemplates(byStage);
        setDrafts(bodyByStage);
      } catch (error: any) {
        toast('Error', error.response?.data?.error || 'No se pudieron cargar las plantillas', 'destructive');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specialtyId]);

  const changedStages = useMemo(
    () => REMINDER_STAGES.filter((s) => drafts[s.key] !== undefined && drafts[s.key] !== templates[s.key]?.body_template).map((s) => s.key),
    [drafts, templates]
  );

  async function saveStage(stage: ReminderStageKey) {
    if (!specialtyId) return;
    try {
      setSavingStage(stage);
      const saved = await reminderTemplatesService.save({
        specialty_id: specialtyId,
        reminder_stage: stage,
        channel: 'whatsapp',
        body_template: drafts[stage] || '',
      });
      setTemplates((current) => ({ ...current, [stage]: saved }));
      setDrafts((current) => ({ ...current, [stage]: saved.body_template }));
      toast('Éxito', 'Plantilla de recordatorio guardada', 'success');
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudo guardar la plantilla', 'destructive');
    } finally {
      setSavingStage(null);
    }
  }

  async function restoreDefaults() {
    if (!specialtyId) return;
    try {
      const restored = await reminderTemplatesService.restoreDefaults(specialtyId);
      const byStage: Record<string, ReminderTemplate> = {};
      const bodyByStage: Record<string, string> = {};
      for (const tpl of restored) {
        if (tpl.reminder_stage && tpl.channel === 'whatsapp') {
          byStage[tpl.reminder_stage] = tpl;
          bodyByStage[tpl.reminder_stage] = tpl.body_template;
        }
      }
      setTemplates((current) => ({ ...current, ...byStage }));
      setDrafts((current) => ({ ...current, ...bodyByStage }));
      toast('Éxito', 'Plantillas restauradas a los valores por especialidad', 'success');
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'No se pudieron restaurar las plantillas', 'destructive');
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plantillas de recordatorio según especialidad</CardTitle>
        <p className="text-sm text-muted-foreground">
          Mensajes adaptados a cada especialidad para la confirmación y los recordatorios 48h, 24h y el día de la cita.
          Solo se incluyen datos logísticos de la cita (sin información clínica sensible). Las plantillas de WhatsApp
          deben estar aprobadas en Meta para el modo live.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1 flex-1 min-w-[220px]">
            <label htmlFor="reminder-specialty" className="text-sm font-medium text-gray-700">
              Especialidad *
            </label>
            <Select
              id="reminder-specialty"
              value={specialtyId}
              onChange={(e) => setSpecialtyId(e.target.value)}
            >
              {specialties.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
              ))}
            </Select>
          </div>
          <Button type="button" variant="outline" onClick={() => void restoreDefaults()} disabled={!specialtyId}>
            Restaurar valores por defecto
          </Button>
        </div>

        <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
          Variables disponibles (sin datos clínicos):{' '}
          {REMINDER_VARIABLES.map((v) => (
            <code key={v} className="mr-2 rounded bg-white px-1.5 py-0.5 border border-gray-200">{`{{${v}}}`}</code>
          ))}
        </div>

        {REMINDER_STAGES.map((stage) => {
          const body = drafts[stage.key] ?? '';
          const isDirty = changedStages.includes(stage.key);
          return (
            <div key={stage.key} className="space-y-2 rounded-lg border border-input p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-gray-800">{stage.label}</h4>
                  <p className="text-xs text-muted-foreground">
                    Plantilla WhatsApp aprobada: <code>{stage.whatsappTemplate}</code>
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={!isDirty || savingStage === stage.key}
                  onClick={() => void saveStage(stage.key)}
                >
                  {savingStage === stage.key ? 'Guardando...' : 'Guardar'}
                </Button>
              </div>
              <textarea
                aria-label={`Mensaje de ${stage.label}`}
                rows={3}
                maxLength={1000}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={body}
                onChange={(e) => setDrafts((current) => ({ ...current, [stage.key]: e.target.value }))}
                placeholder="Escriba el mensaje usando las variables disponibles"
              />
              <div className="rounded-md border border-dashed border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
                <span className="font-medium">Vista previa:</span> {previewReminderBody(body)}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
