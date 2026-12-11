/**
 * Hafif SVG grafikler (harici grafik kütüphanesi yok). Renkler tema tokenlarından gelir.
 * Her grafik bir metin özeti (figcaption/sr-only) içerir; bakiye gizlemede değerler gösterilmez.
 */
import { useId, useMemo, useState, type ReactNode } from 'react'
import { usePrefs } from '../../app/prefs'
import { formatMoney, type CurrencyCode } from '../../domain/money'

export const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)']

// ---------------------------------------------------------------- Donut

export interface DonutSlice { key: string; label: string; value: number; color?: string }

export function DonutChart({ slices, centerLabel, centerValue, size = 220, thickness = 26, summary, active, onActive }: {
  slices: DonutSlice[]; centerLabel: string; centerValue: ReactNode; size?: number; thickness?: number; summary: string; active?: string | null; onActive?(key: string | null): void
}) {
  const total = slices.reduce((s, x) => s + Math.max(0, x.value), 0)
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  const gap = slices.length > 1 ? 3 : 0
  let offset = 0
  return (
    <figure style={{ margin: 0, position: 'relative', width: '100%', maxWidth: size, aspectRatio: '1', justifySelf: 'center' }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="chart" role="img" aria-label={summary}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={thickness} />
        {total > 0 && slices.map((s, i) => {
          const len = (Math.max(0, s.value) / total) * c
          const dash = Math.max(0, len - gap)
          const el = (
            <circle
              key={s.key}
              cx={size / 2} cy={size / 2} r={r} fill="none"
              stroke={s.color ?? CHART_COLORS[i % CHART_COLORS.length]}
              strokeWidth={active === s.key ? thickness + 6 : thickness}
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ transition: 'stroke-width 160ms', cursor: onActive ? 'pointer' : undefined, opacity: active && active !== s.key ? 0.55 : 1 }}
              onPointerEnter={() => onActive?.(s.key)}
              onPointerLeave={() => onActive?.(null)}
              onClick={() => onActive?.(active === s.key ? null : s.key)}
            />
          )
          offset += len
          return el
        })}
      </svg>
      <div className="donut-center" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', pointerEvents: 'none' }}>
        <div>
          <div className="small muted">{centerLabel}</div>
          <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>{centerValue}</div>
        </div>
      </div>
    </figure>
  )
}

// ---------------------------------------------------------------- Line / Area

export interface Point { x: string; y: number; label?: string }

function niceMax(v: number) {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
}

export function LineChart({ points, currency, height = 180, summary, compact, color = 'var(--chart-line)', fill = 'var(--chart-fill)', xLabels, allowNegative }: {
  points: Point[]; currency: CurrencyCode; height?: number; summary: string; compact?: boolean; color?: string; fill?: string; xLabels?: number[]; allowNegative?: boolean
}) {
  const { hidden } = usePrefs()
  const id = useId().replace(/:/g, '')
  const [hover, setHover] = useState<number | null>(null)
  const W = 600
  const padL = compact ? 2 : 8, padR = compact ? 4 : 8, padT = compact ? 6 : 12, padB = compact ? 4 : 24
  const ys = points.map(p => p.y)
  const minY = allowNegative ? Math.min(0, ...ys) : 0
  const maxY = compact ? Math.max(...ys, 1) : niceMax(Math.max(...ys, 1))
  const span = maxY - minY || 1
  const sx = (i: number) => padL + (points.length <= 1 ? (W - padL - padR) / 2 : (i / (points.length - 1)) * (W - padL - padR))
  const sy = (v: number) => padT + (1 - (v - minY) / span) * (height - padT - padB)
  const path = useMemo(() => {
    if (!points.length) return ''
    // Monoton kübik yumuşatma yerine hafif Catmull-Rom: gerçek veri noktalarından geçer
    let d = `M${sx(0)},${sy(points[0]!.y)}`
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 2] ?? points[i - 1]!, p1 = points[i - 1]!, p2 = points[i]!, p3 = points[i + 1] ?? p2
      const t = 0.18
      const c1x = sx(i - 1) + (sx(i) - sx(Math.max(0, i - 2))) * t
      const c1y = sy(p1.y) + (sy(p2.y) - sy(p0.y)) * t
      const c2x = sx(i) - (sx(Math.min(points.length - 1, i + 1)) - sx(i - 1)) * t
      const c2y = sy(p2.y) - (sy(p3.y) - sy(p1.y)) * t
      d += ` C${c1x},${Math.min(sy(minY), c1y)} ${c2x},${Math.min(sy(minY), c2y)} ${sx(i)},${sy(p2.y)}`
    }
    return d
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, height, minY, maxY])
  if (!points.length) return null
  const area = `${path} L${sx(points.length - 1)},${sy(minY)} L${sx(0)},${sy(minY)} Z`
  const h = hover !== null ? points[hover] : null
  const onMove = (clientX: number, rect: DOMRect) => {
    const x = ((clientX - rect.left) / rect.width) * W
    const i = Math.round(((x - padL) / (W - padL - padR)) * (points.length - 1))
    setHover(Math.max(0, Math.min(points.length - 1, i)))
  }
  return (
    <figure className="chart-wrap" style={{ margin: 0 }}>
      <svg
        viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="chart" style={{ height }} role="img" aria-label={summary}
        onPointerMove={e => !compact && onMove(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={e => !compact && onMove(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={fill} />
            <stop offset="1" stopColor={fill} stopOpacity="0" />
          </linearGradient>
        </defs>
        {!compact && [0.25, 0.5, 0.75, 1].map(f => <line key={f} x1={padL} x2={W - padR} y1={sy(minY + span * f)} y2={sy(minY + span * f)} stroke="var(--chart-grid)" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />)}
        {!compact && <line x1={padL} x2={W - padR} y1={sy(0)} y2={sy(0)} stroke="var(--chart-grid)" vectorEffect="non-scaling-stroke" />}
        <path d={area} fill={`url(#g${id})`} />
        <path d={path} fill="none" stroke={color} strokeWidth={compact ? 2.2 : 2.4} vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
        {h && hover !== null && <line x1={sx(hover)} x2={sx(hover)} y1={padT} y2={height - padB} stroke="var(--text-3)" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />}
      </svg>
      {compact && points.length > 0 && (
        <span aria-hidden style={{ position: 'absolute', left: `${(sx(points.length - 1) / W) * 100}%`, top: sy(points[points.length - 1]!.y), width: 8, height: 8, borderRadius: 8, background: color, transform: 'translate(-50%,-50%)', boxShadow: '0 0 0 3px rgba(160,233,178,.25)' }} />
      )}
      {h && hover !== null && (
        <span className="chart-tip" style={{ left: `${(sx(hover) / W) * 100}%`, top: sy(h.y) }}>
          {h.label ?? h.x}: {hidden ? '••••' : formatMoney(h.y, currency)}
        </span>
      )}
      {!compact && xLabels && (
        <div style={{ position: 'relative', height: 16, marginTop: -16 }} aria-hidden>
          {xLabels.map(i => points[i] && (
            <span key={i} className="xsmall faint" style={{ position: 'absolute', left: `${(sx(i) / W) * 100}%`, transform: i === 0 ? 'none' : i === points.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)', whiteSpace: 'nowrap' }}>{points[i]!.label ?? points[i]!.x}</span>
          ))}
        </div>
      )}
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  )
}

// ---------------------------------------------------------------- Bars

export interface BarGroup { key: string; label: string; values: { value: number; color: string; name: string }[] }

export function BarChart({ groups, currency, height = 180, summary }: { groups: BarGroup[]; currency: CurrencyCode; height?: number; summary: string }) {
  const { hidden } = usePrefs()
  const [hover, setHover] = useState<{ g: number; v: number } | null>(null)
  const W = 600, padB = 24, padT = 10
  const max = niceMax(Math.max(1, ...groups.flatMap(g => g.values.map(v => v.value))))
  const gw = (W - 8) / Math.max(1, groups.length)
  const perGroup = groups[0]?.values.length ?? 1
  const bw = Math.min(26, (gw * 0.64) / perGroup)
  const sy = (v: number) => padT + (1 - v / max) * (height - padT - padB)
  return (
    <figure className="chart-wrap" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${height}`} className="chart" style={{ height }} role="img" aria-label={summary} onPointerLeave={() => setHover(null)}>
        {[0.5, 1].map(f => <line key={f} x1={0} x2={W} y1={sy(max * f)} y2={sy(max * f)} stroke="var(--chart-grid)" strokeDasharray="3 5" />)}
        <line x1={0} x2={W} y1={sy(0)} y2={sy(0)} stroke="var(--chart-grid)" />
        {groups.map((g, gi) => {
          const x0 = 4 + gi * gw + (gw - bw * perGroup - (perGroup - 1) * 4) / 2
          return (
            <g key={g.key}>
              {g.values.map((v, vi) => {
                const y = sy(Math.max(0, v.value))
                const hgt = Math.max(v.value > 0 ? 3 : 0, sy(0) - y)
                return (
                  <rect key={vi} x={x0 + vi * (bw + 4)} y={sy(0) - hgt} width={bw} height={hgt} rx={Math.min(6, bw / 2)} fill={v.color}
                    opacity={hover && (hover.g !== gi || hover.v !== vi) ? 0.6 : 1}
                    onPointerEnter={() => setHover({ g: gi, v: vi })} onPointerDown={() => setHover({ g: gi, v: vi })} />
                )
              })}
              <text x={4 + gi * gw + gw / 2} y={height - 6} textAnchor="middle">{g.label}</text>
            </g>
          )
        })}
      </svg>
      {hover && groups[hover.g] && (
        <span className="chart-tip" style={{ left: `${((4 + hover.g * gw + gw / 2) / W) * 100}%`, top: sy(groups[hover.g]!.values[hover.v]!.value) }}>
          {groups[hover.g]!.label} · {groups[hover.g]!.values[hover.v]!.name}: {hidden ? '••••' : formatMoney(groups[hover.g]!.values[hover.v]!.value, currency)}
        </span>
      )}
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  )
}
