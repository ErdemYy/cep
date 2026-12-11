/**
 * Hatırlatmaları takvim uygulamasına aktarmak için ICS üretir.
 * Gizlilik: etkinlik başlıkları genel tutulur (ör. "Abonelik ödemesi"); tutar, hesap adı veya kart bilgisi eklenmez.
 */
import type { ISODate } from '../domain/dates'

export interface IcsEvent { uid: string; date: ISODate; title: string }

function esc(text: string) {
  return text.replace(/[;,\\]/g, m => '\\' + m).replace(/\r?\n/g, '\\n')
}

export function buildICS(events: IcsEvent[], stamp = new Date()): string {
  const dt = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Cep//Kisisel Finans//TR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const e of events) {
    const d = e.date.replace(/-/g, '')
    lines.push('BEGIN:VEVENT', `UID:${esc(e.uid)}@cep.local`, `DTSTAMP:${dt}`, `DTSTART;VALUE=DATE:${d}`, `SUMMARY:${esc(e.title)}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}
