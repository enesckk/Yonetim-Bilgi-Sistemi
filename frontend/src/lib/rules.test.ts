import { describe, expect, it } from 'vitest'
import { eventPhase, eventPhaseLabel } from '@/api/eventsApi'

describe('event status presentation', () => {
  it('keeps an elapsed planned event planned until it is completed', () => {
    const past = '2020-10-06T17:00:00Z'
    expect(eventPhase(2, past)).toBe('planned')
    expect(eventPhaseLabel(2, past)).toBe('Planlandı')
    expect(eventPhase(4, past)).toBe('done')
    expect(eventPhaseLabel(4, past)).toBe('Yapıldı')
  })
})
import { formatRate, levelFromCoverage } from '@/lib/coverage'
import { eventVenueCatalog, isLibraryVenue, venueSections } from '@/lib/eventVenues'
import { formatPhone } from '@/lib/phone'

describe('levelFromCoverage', () => {
  it('keeps neighborhoods without activity in the red band', () => {
    expect(levelFromCoverage(0, 80)).toBe('low')
    expect(levelFromCoverage(null, 80)).toBe('low')
  })

  it('uses rate bands when activity exists', () => {
    expect(levelFromCoverage(1, null)).toBe('low')
    expect(levelFromCoverage(1, 19)).toBe('low')
    expect(levelFromCoverage(1, 20)).toBe('low')
    expect(levelFromCoverage(1, 24.99)).toBe('low')
    expect(levelFromCoverage(1, 25)).toBe('medium')
    expect(levelFromCoverage(1, 49.9)).toBe('medium')
    expect(levelFromCoverage(1, 50)).toBe('good')
  })
})

describe('formatRate', () => {
  it('formats percent in tr-TR', () => {
    expect(formatRate(null)).toBe('—')
    expect(formatRate(12.5)).toBe('%12,5')
  })
})

describe('isLibraryVenue', () => {
  it('identifies libraries without classifying Sami Benli as a library venue', () => {
    expect(isLibraryVenue({ name: 'Mehmet Akif Ersoy Gençlik Kütüphanesi' } as never)).toBe(true)
    expect(isLibraryVenue({ name: 'Mehmet Akif Salonu' } as never)).toBe(false)
    expect(isLibraryVenue({ code: 'SAMI', name: 'M. Sami Benli Kütüphanesi' } as never)).toBe(false)
    expect(isLibraryVenue({ code: 'GK_ZEYTINLI', name: 'Zeytinli ŞESEM', facilityCategoryName: 'Kütüphane' } as never)).toBe(false)
    expect(isLibraryVenue({ name: 'Zeytinli ŞESEM', facilityCategoryName: 'Kütüphane' } as never)).toBe(false)
  })
})

describe('event venue catalog', () => {
  it('reuses library facility IDs and separates Sami Benli from the library group', () => {
    const catalog = eventVenueCatalog([
      { id: 'library', name: 'Aktoprak Gençlik Kütüphanesi', type: 6, status: 1 },
      { id: 'sami', code: 'SAMI', name: 'M. Sami Benli Kütüphanesi', type: 6, status: 1 },
      { id: 'closed', name: 'Kapalı Kütüphane', type: 6, status: 3 },
    ] as Parameters<typeof eventVenueCatalog>[0])
    expect(venueSections(catalog.others).map(({ label, venues }) => [label, venues.map((venue) => venue.id)]))
      .toEqual([['Diğer tesisler', ['sami']], ['Kütüphaneler', ['library']]])
  })
})

describe('formatPhone', () => {
  it('formats 11-digit numbers', () => {
    expect(formatPhone('05321234567')).toBe('0532 123 45 67')
  })
})

describe('director page permissions', () => {
  it('hides excel import and keeps admin catalog pages off the director account', async () => {
    const { canImportEvents, canImportEmployees } = await import('@/auth/roles')
    const director = { roles: ['DIRECTOR'] } as never
    const admin = { roles: ['SYSTEM_ADMIN'] } as never
    expect(canImportEvents(director)).toBe(false)
    expect(canImportEmployees(director)).toBe(false)
    expect(canImportEvents(admin)).toBe(true)
    expect(canImportEmployees(admin)).toBe(true)
  })
})
