import { SelectField, TextField } from '../ui/fields'
import { PERIOD_LABELS } from '../../domain/recurrence'
import type { Period, Recurrence } from '../../domain/types'

export function RecurrenceField({ value, onChange, label = 'Tekrar sıklığı' }: { value: Recurrence; onChange(r: Recurrence): void; label?: string }) {
  return (
    <div className="form-grid">
      <SelectField<Period> label={label} value={value.period} onChange={p => onChange(p === 'custom' ? { period: p, intervalDays: value.intervalDays ?? 30 } : { period: p })}
        options={(Object.keys(PERIOD_LABELS) as Period[]).map(p => ({ value: p, label: PERIOD_LABELS[p] }))} />
      {value.period === 'custom' && (
        <TextField label="Kaç günde bir" inputMode="numeric" value={String(value.intervalDays ?? '')}
          onChange={e => { const n = Number(e.target.value.replace(/\D/g, '')); onChange({ period: 'custom', intervalDays: Number.isFinite(n) ? n : 0 }) }} hint="1–366 gün" />
      )}
    </div>
  )
}
