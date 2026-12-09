'use client';

import { useState, type FormEvent } from 'react';
import { Button, Input, Select } from '@/shared/ui';
import type { ManualSkillPayload, SkillStatus } from '@/entities/skill';

interface ManualSkillFormProps {
  skillOptions: { value: string; label: string }[];
  goalTitle: string | null;
  pending: string | null;
  onSubmit: (payload: ManualSkillPayload) => Promise<boolean>;
}

type ManualStatus = Extract<SkillStatus, 'learning' | 'mastered'>;

const STATUS_OPTIONS: { value: ManualStatus; label: string }[] = [
  { value: 'mastered', label: 'Освоено' },
  { value: 'learning', label: 'В процессе' },
];

/** Ручная отметка навыка: цель — не все навыки попадают в автоимпорт. */
export function ManualSkillForm({
  skillOptions,
  goalTitle,
  pending,
  onSubmit,
}: ManualSkillFormProps) {
  const [skillId, setSkillId] = useState('');
  const [status, setStatus] = useState<ManualStatus>('mastered');
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);

  const busy = pending === 'manual';
  const noGoal = skillOptions.length === 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!skillId) return;
    const ok = await onSubmit({
      skillId,
      status,
      note: note.trim() ? note.trim() : null,
    });
    if (ok) {
      setSkillId('');
      setNote('');
      setTouched(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-6 lg:sticky lg:top-24">
      <h2 className="text-lg font-semibold text-text">Добавить вручную</h2>
      <p className="mt-1 text-sm leading-relaxed text-secondary">
        Отметьте навык, который не нашёлся в сервисах: проект, курс или работа.
      </p>

      {noGoal ? (
        <p className="mt-4 rounded-xl border border-dashed border-border bg-page px-4 py-6 text-sm leading-relaxed text-secondary">
          Сначала выберите цель обучения — навыки для ручной отметки берутся из её
          карты.
        </p>
      ) : (
        <form className="mt-4 space-y-4" onSubmit={submit}>
          <Select
            name="manual-skill"
            label="Навык"
            placeholder="Выберите навык"
            options={skillOptions}
            value={skillId}
            error={touched && !skillId}
            errorText="Выберите навык из списка"
            disabled={busy}
            onChange={(event) => setSkillId(event.target.value)}
          />
          <Select
            name="manual-status"
            label="Статус"
            options={STATUS_OPTIONS}
            value={status}
            disabled={busy}
            onChange={(event) => setStatus(event.target.value as ManualStatus)}
          />
          <Input
            name="manual-note"
            label="Комментарий"
            placeholder="Проект, курс, работа"
            helperText={`Необязательно · цель: ${goalTitle ?? '—'}`}
            maxLength={300}
            value={note}
            disabled={busy}
            onChange={(event) => setNote(event.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            className="w-full"
            isLoading={busy}
            disabled={busy || !skillId}
          >
            Сохранить навык
          </Button>
        </form>
      )}

      <div className="mt-5 rounded-xl bg-page p-3">
        <p className="text-xs font-semibold text-text">Почему это безопасно</p>
        <p className="mt-1 text-xs leading-relaxed text-secondary">
          Комментарий виден только вам и хранится вместе с отметкой навыка — его
          можно удалить вместе с навыком.
        </p>
      </div>
    </section>
  );
}
