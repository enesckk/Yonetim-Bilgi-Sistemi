import { useEffect, useState } from 'react'
import { fetchEventYearSummary, type EventYearSummary } from '@/api/eventsApi'

export const currentEventYear = () => Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Europe/Istanbul' }).format(new Date()))
export function EventYearOverview({ facilityId, compact = false, facilityCount }: { facilityId?: string; compact?: boolean; facilityCount?: number }) {
  const facilitiesOnly = facilityCount !== undefined
  const [year, setYear] = useState(currentEventYear)
  const [summary, setSummary] = useState<EventYearSummary | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    setSummary(null)
    setError('')
    fetchEventYearSummary(year, facilityId, facilitiesOnly).then((data) => {
      if (active) setSummary(data)
    }).catch((e) => { if (active) setError(e instanceof Error ? e.message : 'Yıllık özet yüklenemedi.') })
    return () => { active = false }
  }, [year, facilityId, facilitiesOnly, retry])
  return (
    <section className={`event-year-overview${compact ? ' is-compact' : ''}${facilitiesOnly ? ' is-facilities' : ''}`} aria-label="Yıllık faaliyet özeti">
      <header>
        <div>{facilitiesOnly ? <h2>{year} tesis özeti</h2> : <><span className="annual-eyebrow">YILLIK GÖRÜNÜM</span><h3>{year} faaliyet özeti</h3></>}</div>
        <label>Yıl<select aria-label="Özet yılı" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {Array.from({ length: currentEventYear() - 2018 + 2 }, (_, i) => currentEventYear() + 1 - i).map((y) => <option key={y} value={y}>{y}</option>)}
        </select></label>
      </header>

      <div className="event-year-metrics" aria-busy={!summary && !error}>
        {facilitiesOnly ? (
          <div>
            <span>Toplam tesis</span>
            <strong>{facilityCount.toLocaleString('tr-TR')}</strong>
            <small>Kütüphaneler dahil</small>
          </div>
        ) : (
          <>
            <div><span>Yapılan etkinlik</span><strong>{summary ? summary.completedEvents.toLocaleString('tr-TR') : '—'}</strong><small>Gezi ve programlar dahil</small></div>
            <div><span>Tamamlanan proje</span><strong>{summary ? summary.completedProjects.toLocaleString('tr-TR') : '—'}</strong><small>Yıl içindeki projeler</small></div>
          </>
        )}
        {(facilitiesOnly || facilityId) && (
          <div className="is-attendance">
            <span>Kayıtlı tesis ziyareti</span>
            <strong>{summary?.facilityVisits?.toLocaleString('tr-TR') ?? '—'}</strong>
            <small>{summary && summary.facilityVisits == null ? 'Ziyaret verisi girilmemiş' : 'Tesislerin kayıtlı ziyaret toplamı'}</small>
          </div>
        )}
        <div className={facilitiesOnly || facilityId ? undefined : 'is-attendance'}>
          <span>{facilitiesOnly || facilityId ? 'Etkinlik ve proje katılımı' : 'Erişilen vatandaş'}</span>
          <strong>{summary && (!facilitiesOnly || summary.recordsWithAttendance > 0) ? summary.totalAttendance.toLocaleString('tr-TR') : '—'}</strong>
          <small>{facilitiesOnly && summary?.recordsWithAttendance === 0 ? 'Katılım verisi girilmemiş' : 'Kayıtlı toplam katılım'}</small>
        </div>
      </div>
      {error && <p className="form-error" role="alert">{error} <button type="button" className="btn-secondary" onClick={() => setRetry((n) => n + 1)}>Tekrar dene</button></p>}
      <p className="event-year-footnote">Başlangıç tarihi seçilen yılda olan gerçekleşmiş kayıtlar esas alınır. {facilitiesOnly || facilityId ? 'Ziyaret ve etkinlik katılımı ayrı kaynaklardan gelir. Sayılar tekil kişi sayısını göstermez.' : 'Katılım toplamı tekil kişi sayısı değildir; beklenen katılım dahil edilmez.'}</p>
    </section>
  )
}
