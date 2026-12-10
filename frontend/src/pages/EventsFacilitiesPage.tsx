import { EventYearOverview } from '@/components/EventYearOverview'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { eventPhase, fetchEvents, type EventListItem } from '@/api/eventsApi'
import { fetchOrganizationTree } from '@/api/organizationApi'
import { ApiClientError } from '@/api/client'
import { useAuth } from '@/auth/AuthContext'
import { PermissionCodes } from '@/auth/permissionCodes'
import { eventVenueCatalog, matchesVenue, venueCards, type VenueCard } from '@/lib/eventVenues'

function clock(iso: string, isDateOnly = false) {
  if (isDateOnly) return 'Saat belirtilmemiş'
  return new Date(iso).toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Istanbul',
  })
}

function dayLabel(iso: string) {
  return new Date(iso).toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Europe/Istanbul',
  })
}

function hallChips(subtitle: string) {
  return subtitle
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
}

function splitEvents(items: EventListItem[]) {
  const upcoming: EventListItem[] = []
  const past: EventListItem[] = []
  for (const e of items) {
    const phase = eventPhase(e.status, e.startAtUtc)
    if (phase === 'planned') upcoming.push(e)
    else if (phase === 'done') past.push(e)
  }
  upcoming.sort((a, b) => +new Date(a.startAtUtc) - +new Date(b.startAtUtc))
  past.sort((a, b) => +new Date(b.startAtUtc) - +new Date(a.startAtUtc))
  return { upcoming, past }
}

function VenueAgenda({
  items,
  empty,
  selectedName,
  markNext,
}: {
  items: EventListItem[]
  empty: string
  selectedName: string
  markNext?: boolean
}) {
  if (items.length === 0) return <p className="events-venue-empty">{empty}</p>
  return (
    <ul className="events-venue-agenda">
      {items.map((e, i) => (
        <li key={e.id} className={markNext && i === 0 ? 'is-next' : ''}>
          <Link to={`/events/${e.id}`}>
            <span className="events-venue-when">
              <time dateTime={e.startAtUtc}>{dayLabel(e.startAtUtc)}</time>
              <span className={e.isDateOnly ? 'is-date-only' : ''}>{clock(e.startAtUtc, e.isDateOnly)}</span>
            </span>
            <span className="events-venue-agenda-body">
              <strong>
                {markNext && i === 0 ? <span className="events-venue-next-tag">Sıradaki</span> : null}
                {e.title}
              </strong>
              {(e.facilityName && e.facilityName !== selectedName) || e.attendanceCount != null ? (
                <span className="events-venue-agenda-meta">
                  {e.facilityName && e.facilityName !== selectedName ? <span>{e.facilityName}</span> : null}
                  {e.attendanceCount != null ? (
                    <span>{e.attendanceCount.toLocaleString('tr-TR')} kişi</span>
                  ) : null}
                </span>
              ) : null}
            </span>
            {e.status === 1 ? <span className="event-status-pill status-1">Taslak</span> : null}
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function EventsFacilitiesPage() {
  const { hasPermission } = useAuth()
  const canView =
    hasPermission(PermissionCodes.EventsView) || hasPermission(PermissionCodes.OrganizationView)
  const canManage = hasPermission(PermissionCodes.EventsManage)
  const [searchParams, setSearchParams] = useSearchParams()

  const [cards, setCards] = useState<VenueCard[]>([])
  const [events, setEvents] = useState<EventListItem[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const selectedId = searchParams.get('facility') ?? ''

  const load = useCallback(async () => {
    if (!canView) return
    setLoading(true)
    setError(null)
    try {
      const [tree, list] = await Promise.all([
        fetchOrganizationTree(),
        fetchEvents(),
      ])
      setCards(venueCards(eventVenueCatalog(tree)))
      setEvents(list.items.filter((e) => e.status !== 3))
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Tesis programı yüklenemedi.')
    } finally {
      setLoading(false)
    }
  }, [canView])

  useEffect(() => {
    void load()
  }, [load])

  const visible = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR')
    if (!q) return cards
    return cards.filter(
      (c) =>
        c.name.toLocaleLowerCase('tr-TR').includes(q) ||
        c.subtitle.toLocaleLowerCase('tr-TR').includes(q),
    )
  }, [cards, search])

  const selected = cards.find((card) => card.id === selectedId)
  const libraries = cards.filter((card) => card.library).length
  const catalogGroups = [
    { title: 'Tesisler', items: visible.filter((card) => !card.library) },
    { title: 'Kütüphaneler', items: visible.filter((card) => card.library) },
  ]

  function selectFacility(id: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (id) next.set('facility', id)
      else next.delete('facility')
      return next
    })
  }

  const grouped = useMemo(() => {
    if (!selected) return { upcoming: [] as EventListItem[], past: [] as EventListItem[] }
    return splitEvents(events.filter((e) => matchesVenue(e.facilityId, selected.ids)))
  }, [events, selected])

  const recordCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const event of events) {
      if (event.facilityId) counts.set(event.facilityId, (counts.get(event.facilityId) ?? 0) + 1)
    }
    return counts
  }, [events])

  if (!canView) {
    return (
      <div className="panel">
        <p className="form-error">Tesis programını görüntüleme yetkiniz yok.</p>
      </div>
    )
  }

  return (
    <div className="events-page events-venue-page">
      <section className="panel">
        <header className="events-venue-page-head">
          <div>
            <h1>Tesis programı</h1>
            <p>Tesis ve kütüphanelerin programlarını ve kayıtlı katılımını inceleyin.</p>
          </div>
        </header>

        {error && <p className="form-error" role="alert">{error} <button type="button" className="btn-secondary" onClick={() => void load()}>Tekrar dene</button></p>}
        {!loading && !error && (
          <div className="facility-overview">
            <EventYearOverview facilityCount={cards.length} />
            {cards.length > 0 && (
              <section className="facility-distribution" aria-labelledby="facility-distribution-title">
                <h2 id="facility-distribution-title">Tesis dağılımı</h2>
                <div className="facility-distribution-bar" aria-hidden="true">
                  <span style={{ flexGrow: cards.length - libraries }} />
                  <span style={{ flexGrow: libraries }} />
                </div>
                <dl>
                  <div><dt>Genel tesisler</dt><dd>{cards.length - libraries}</dd></div>
                  <div><dt>Kütüphaneler</dt><dd>{libraries}</dd></div>
                </dl>
              </section>
            )}
          </div>
        )}
        {loading ? (
          <div className="ui-skeleton-stack">
            <span className="ui-skeleton" />
            <span className="ui-skeleton" />
          </div>
        ) : error ? null : cards.length === 0 ? (
          <p className="muted">Gösterilecek tesis yok.</p>
        ) : (
          <div className="events-venue-layout">
            <aside className="events-venue-rail">
              <div className="events-venue-rail-head">
                <strong>Tesis seçin</strong>
                <span>{visible.length} sonuç</span>
              </div>
              <form className="events-venue-search" role="search" onSubmit={(e) => e.preventDefault()}>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tesis ara…"
                  aria-label="Tesis ara"
                />
              </form>
              {visible.length === 0 ? (
                <p className="events-venue-empty" role="status">Eşleşen tesis yok.</p>
              ) : (
                <div className="facility-directory">
                  {catalogGroups.map(({ title, items }) => items.length > 0 && (
                    <section key={title} className="facility-directory-group">
                      <h3>{title} <span>{items.length}</span></h3>
                      <ul className="events-venue-list">
                        {items.map((item) => {
                          const total = item.ids.reduce((sum, id) => sum + (recordCounts.get(id) ?? 0), 0)
                          const on = selected?.id === item.id
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                className={`events-venue-card${on ? ' is-on' : ''}`}
                                aria-pressed={on}
                                aria-controls="facility-selection-detail"
                                onClick={() => selectFacility(item.id)}
                              >
                                <span className="events-venue-card-copy">
                                  <strong>{item.name}</strong>
                                  <em>{total ? `${total.toLocaleString('tr-TR')} kayıt` : 'Henüz kayıt yok'}</em>
                                </span>
                                <span className="events-venue-card-arrow" aria-hidden="true">›</span>
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </aside>

            {selected ? (
              <div className="events-venue-detail" id="facility-selection-detail">
                <header className="events-venue-detail-head">
                  <div>
                    <h3 aria-live="polite">{selected.name}</h3>
                    {(selected.contactName || selected.phone) && <p className="venue-source-contact"><span>Tesis yetkilisi: {selected.contactName || 'Belirtilmemiş'}</span>{selected.phone && <span>{selected.phone}</span>}</p>}
                    {selected.subtitle ? (
                      <p className="events-venue-halls">
                        {hallChips(selected.subtitle).map((hall) => (
                          <span key={hall}>{hall}</span>
                        ))}
                      </p>
                    ) : null}
                  </div>
                  <div className="events-venue-detail-actions">
                    <button type="button" className="btn-secondary" onClick={() => selectFacility('')}>Genel görünüm</button>
                    <Link
                      to={`/events/calendar?facility=${encodeURIComponent(selected.id)}`}
                      className="btn-link"
                    >
                      Takvim
                    </Link>
                    {canManage ? (
                      <Link
                        to={`/events/new?facility=${encodeURIComponent(selected.id)}`}
                        className="btn-primary"
                      >
                        Etkinlik ekle
                      </Link>
                    ) : null}
                  </div>
                </header>

                <EventYearOverview facilityId={selected.id} compact />

                <div className="events-venue-stats" aria-label="Tesis etkinlik özeti">
                  <div><span>Toplam kayıt</span><strong>{grouped.upcoming.length + grouped.past.length}</strong></div>
                  <div><span>Yaklaşan</span><strong>{grouped.upcoming.length}</strong></div>
                  <div><span>Yapılan</span><strong>{grouped.past.length}</strong></div>
                </div>

                <div className="events-venue-agenda-grid">
                  <section className="events-venue-section">
                    <div className="events-venue-section-head"><h4>Yaklaşan</h4><span>{grouped.upcoming.length}</span></div>
                    <VenueAgenda
                      items={grouped.upcoming}
                      empty="Yaklaşan etkinlik yok."
                      selectedName={selected.name}
                      markNext
                    />
                  </section>

                  <section className="events-venue-section">
                    <div className="events-venue-section-head"><h4>Yapılan</h4><span>{grouped.past.length}</span></div>
                    <VenueAgenda
                      items={grouped.past}
                      empty="Yapılmış etkinlik yok."
                      selectedName={selected.name}
                    />
                  </section>
                </div>
              </div>
            ) : (
              <section className="events-venue-detail facility-selection-empty" id="facility-selection-detail">
                <h3>Tesis programını açın</h3>
                <p>Takvimi, yıllık katılımı ve faaliyet kayıtlarını görmek için listeden bir tesis seçin.</p>
              </section>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
