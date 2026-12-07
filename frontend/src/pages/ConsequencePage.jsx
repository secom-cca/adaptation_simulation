import React, { useState } from 'react'
import { useTranslation } from '../contexts/LanguageContext.jsx'
import { englishEventCopy } from '../data/eventCopyEn.js'
import s from './ConsequencePage.module.css'

const EVENT_IMAGE_BY_ID = {
  flood_damage: '/events/major_flood_damage.png',
  flood_damage_N: '/events/major_flood_damage.png',
  major_flood_damage: '/events/major_flood_damage.png',
  major_flood_damage_N: '/events/major_flood_damage.png',
  large_flood_damage: '/events/major_flood_damage.png',
  large_flood_damage_N: '/events/major_flood_damage.png',
  severe_flood_damage: '/events/severe_flood_damage.png',
  severe_flood_damage_N: '/events/severe_flood_damage.png',
  flood: '/events/major_flood_damage.png',
  drought: '/events/crop_production_critical.png',
  water_quality: '/events/ecosystem_critical.png',

  crop_production_low: '/events/crop_production_low.png',
  crop_production_critical: '/events/crop_production_critical.png',
  ecosystem_low: '/events/ecosystem_low.png',
  ecosystem_critical: '/events/ecosystem_critical.png',

  forest_area_low: '/events/forest_area_low.png',
  forest_effect_started: '/events/forest_effect_started.png',
  forest_effect_100ha: '/events/forest_effect_100ha.png',
  forest_effect_200ha: '/events/forest_effect_100ha.png',
  forest_effect_300ha: '/events/forest_effect_300ha.png',
  forest_effect_600ha: '/events/forest_effect_300ha.png',
  forest_effect_1000ha: '/events/forest_effect_300ha.png',
  forest_investment_started: '/events/forest_effect_started.png',
  forest_policy_needed: '/events/forest_policy_needed.png',

  high_risk_low: '/events/high_risk_low.png',
  house_migration_started: '/events/relocation_effect_started.png',
  house_migration_step_N: '/events/relocation_effect_started.png',
  house_migration_near_cap: '/events/relocation_demand.png',
  relocation_effect_started: '/events/relocation_effect_started.png',
  relocation_demand: '/events/relocation_demand.png',

  paddy_dam_started: '/events/paddy_dam_started.png',
  paddy_dam_5mm: '/events/paddy_dam_5mm.png',
  paddy_dam_full: '/events/paddy_dam_full.png',

  levee_started: '/events/levee_started.png',
  levee_completed: '/events/levee_completed.png',
  levee_20mm_step_N: '/events/levee_20mm_step_N.png',

  resident_capacity_low: '/events/resident_capacity_low.png',
  resident_capacity_started: '/events/resident_capacity_started.png',
  resident_capacity_improved: '/events/resident_capacity_improved.png',
  resident_capacity_high: '/events/resident_capacity_high.png',
  resident_capacity_turn_effect: '/events/resident_capacity_improved.png',
  resident_capacity_near_cap: '/events/resident_capacity_high.png',
  high_risk_houses_unmanaged: '/events/high_risk_low.png',

  rnd_started: '/events/rnd_started.png',
  rnd_tolerance_improved: '/events/rnd_tolerance_improved.png',
  rnd_tolerance_improved_N: '/events/rnd_tolerance_improved_N.png',
  rnd_tolerance_near_cap: '/events/rnd_tolerance_improved_N.png',

  crop_production_avoided: '/events/crop_production_low.png',
  ecosystem_decline_avoided: '/events/ecosystem_low.png',

  budget_low: '/events/migration_budget_pressure.png',
  budget_critical: '/events/migration_budget_pressure.png',
  migration_budget_pressure: '/events/migration_budget_pressure.png',
  report: '/events/report.png',
}

const EVENT_VIEW_BY_CATEGORY = {
  flood: {
    color: '#3d6b8f',
    subtitle: 'RIVER FLOODING',
    titleJa: '洪水被害が発生しました', titleEn: 'Flood damage occurred',
  },
  climate: {
    color: '#3d6b8f',
    subtitle: 'CLIMATE',
    titleJa: '極端な雨が発生しました', titleEn: 'Extreme rainfall occurred',
  },
  crop: {
    color: '#8c6b1a',
    subtitle: 'AGRICULTURE',
    titleJa: '農作物への影響が出ています', titleEn: 'Crops are being affected',
  },
  ecosystem: {
    color: '#4a7a3a',
    subtitle: 'ECOSYSTEM',
    titleJa: '生態系への影響が出ています', titleEn: 'The ecosystem is being affected',
  },
  policy_effect: {
    color: '#4a8c5c',
    subtitle: 'POLICY EFFECT',
    titleJa: '政策効果が出ています', titleEn: 'Your policy is taking effect',
  },
  budget: {
    color: '#7a5a8c',
    subtitle: 'BUDGET',
    titleJa: '予算に変化が出ています', titleEn: 'The available budget has changed',
  },
  residents: {
    color: '#8c6b3d',
    subtitle: 'RESIDENTS',
    titleJa: '住民への影響が出ています', titleEn: 'Residents are being affected',
  },
  report: {
    color: '#3d6b8f',
    subtitle: 'REPORT',
    titleJa: 'シミュレーションの変化', titleEn: 'Simulation update',
  },
}
EVENT_VIEW_BY_CATEGORY.agriculture = EVENT_VIEW_BY_CATEGORY.crop
EVENT_VIEW_BY_CATEGORY.resident = EVENT_VIEW_BY_CATEGORY.residents

const CANONICAL_EVENT_ID_BY_PATTERN = [
  { pattern: /^flood_damage_\d+$/, id: 'flood_damage_N' },
  { pattern: /^major_flood_damage_\d+$/, id: 'major_flood_damage_N' },
  { pattern: /^large_flood_damage_\d+$/, id: 'large_flood_damage_N' },
  { pattern: /^severe_flood_damage_\d+$/, id: 'severe_flood_damage_N' },
  { pattern: /^house_migration_step_\d+(point)?$/, id: 'house_migration_step_N' },
  { pattern: /^levee_20mm_step_\d+$/, id: 'levee_20mm_step_N' },
  { pattern: /^rnd_tolerance_improved_\d+$/, id: 'rnd_tolerance_improved_N' },
  { pattern: /^resident_capacity_low_turn\d+_summary$/, id: 'resident_capacity_low' },
  { pattern: /^high_risk_houses_unmanaged_turn\d+_summary$/, id: 'high_risk_low' },
]

export default function ConsequencePage({ sim, onDismiss }) {
  const { t, lang } = useTranslation()
  const [reviewedEvents, setReviewedEvents] = useState([])
  const [showSummary, setShowSummary] = useState(false)
  const currentEvent = sim.gameState.pendingEvents?.[0] ?? {}
  const eventId = resolveEventId(currentEvent)
  const view = viewForEvent(currentEvent)
  const image = EVENT_IMAGE_BY_ID[eventId] ?? EVENT_IMAGE_BY_ID.report
  const body = eventBody(currentEvent, lang)
  const floodStats = floodEventStats(currentEvent)
  const remainingCount = sim.gameState.pendingEvents?.length ?? 0

  const handleNext = () => {
    const nextReviewedEvents = [...reviewedEvents, currentEvent]
    setReviewedEvents(nextReviewedEvents)

    if (remainingCount <= 1) {
      setShowSummary(true)
      return
    }

    onDismiss()
  }

  if (showSummary) {
    return (
      <div className={s.page} style={{ '--event-color': view.color }}>
        <section className={s.summaryCard}>
          <div className={s.summaryHeader}>
            <span className={s.subtitle}>{t('consequence.summary.kicker')}</span>
            <h1 className={s.title}>{t('consequence.summary.title')}</h1>
            <p>{t('consequence.summary.description')}</p>
          </div>
          <div className={s.summaryGrid}>
            {reviewedEvents.map((event, index) => (
              <EventSummaryCard key={`${event.id ?? event.key ?? 'event'}-${index}`} event={event} lang={lang} />
            ))}
          </div>
          <button className={s.continueBtn} onClick={onDismiss}>
            {t('consequence.continue')}
          </button>
        </section>
      </div>
    )
  }

  return (
    <div className={s.page} style={{ '--event-color': view.color }}>
      <div className={s.card}>
        <img src={image} alt="" className={s.eventImage} />

        <div className={s.content}>
          <div className={s.meta}>
            <span className={s.yearTag}>YEAR {currentEvent.year ?? '-'}</span>
            <span className={s.subtitle}>{view.subtitle}</span>
            {currentEvent.queueTotal > 1 && (
              <span className={s.tag}>
                {currentEvent.queueIndex} / {currentEvent.queueTotal}
              </span>
            )}
          </div>

          <h1 className={s.title}>{eventTitle(currentEvent, view, lang)}</h1>
          {floodStats && (
            <div className={s.floodStats}>
              <div><span>{lang === 'ja' ? '実際の被害額' : 'Actual damage'}</span><strong>{formatJpy(floodStats.current, lang)}</strong></div>
              <div className={floodStats.reduction >= 0 ? s.reduction : s.increase}>
                <span>{floodStats.reduction >= 0 ? (lang === 'ja' ? '無対策からの被害減少額' : 'Reduction versus no policy') : (lang === 'ja' ? '無対策からの被害増加額' : 'Increase versus no policy')}</span>
                <strong>{formatJpy(Math.abs(floodStats.reduction), lang)}</strong>
              </div>
              <div><span>{lang === 'ja' ? '無対策の場合' : 'Without policy'}</span><strong>{formatJpy(floodStats.baseline, lang)}</strong></div>
            </div>
          )}
          <p className={s.body}>{body}</p>

          <button className={s.continueBtn} onClick={handleNext}>
            {t('consequence.continue')}
          </button>
        </div>
      </div>
    </div>
  )
}

function EventSummaryCard({ event, lang }) {
  const eventId = resolveEventId(event)
  const view = viewForEvent(event)
  const image = EVENT_IMAGE_BY_ID[eventId] ?? EVENT_IMAGE_BY_ID.report

  return (
    <article
      className={s.summaryItem}
      style={{ '--item-color': view.color }}
    >
      <img src={image} alt="" />
      <div>
        <span>YEAR {event.year ?? '-'}</span>
        <strong>{eventTitle(event, view, lang)}</strong>
      </div>
    </article>
  )
}

function resolveEventId(event = {}) {
  const rawId = String(event.id ?? event.key ?? 'report')
  if (EVENT_IMAGE_BY_ID[rawId]) return rawId
  const forestMatch = rawId.match(/^forest_effect_(\d+)ha$/)
  if (forestMatch) return Number(forestMatch[1]) <= 200 ? 'forest_effect_100ha' : 'forest_effect_300ha'
  if (/^rnd_tolerance_step_\d+$/.test(rawId)) return 'rnd_tolerance_improved_N'
  return CANONICAL_EVENT_ID_BY_PATTERN.find(({ pattern }) => pattern.test(rawId))?.id ?? 'report'
}

function viewForEvent(event = {}) {
  const category = String(event.category ?? event.group ?? 'report')
  if (category === 'policy_effect') return EVENT_VIEW_BY_CATEGORY.policy_effect
  if (category === 'flood' || category === 'climate') return EVENT_VIEW_BY_CATEGORY[category]
  return EVENT_VIEW_BY_CATEGORY[category] ?? EVENT_VIEW_BY_CATEGORY.report
}

function eventTitle(event, view, lang) {
  return lang === 'ja'
    ? (event.title || view.titleJa)
    : (englishEventCopy(event, resolveEventId(event)).title ?? view.titleEn)
}

function eventBody(event = {}, lang = 'ja') {
  if (event.category === 'flood' || event.metric === 'annual_flood_damage_jpy') {
    return lang === 'ja' ? (event.message || floodBody(event, lang)) : floodBody(event, lang)
  }

  if (lang === 'en') return englishEventCopy(event, resolveEventId(event)).body || 'An important change occurred in the simulation.'
  if (event.message) return event.message

  const metricValue = Number.isFinite(Number(event.value))
    ? `現在値は${formatNumber(event.value)}です。`
    : ''
  return metricValue || 'シミュレーション内で重要な変化が発生しました。'
}

function floodBody(event = {}, lang = 'ja') {
  const currentDamage = toNumber(event.value)
  const baseline = toNumber(event.baselineValue)
  const diff = toNumber(event.diffFromBaseline)
  const reduction = Number.isFinite(Number(event.diffFromBaseline)) ? diff : baseline - currentDamage
  if (lang === 'en') {
    const comparison = reduction >= 0
      ? `Your policies prevented ${formatJpy(reduction, lang)} in damage.`
      : `Damage increased by ${formatJpy(Math.abs(reduction), lang)}.`
    return `Flood damage this year was ${formatJpy(currentDamage, lang)}. Without policy, the same rainfall would have caused ${formatJpy(baseline, lang)} in damage. ${comparison}`
  }
  const comparison = reduction >= 0
    ? `${formatJpy(reduction, lang)}の被害を抑えています。`
    : `${formatJpy(Math.abs(reduction), lang)}被害が増えています。`

  return (
    `この年の洪水被害額は${formatJpy(currentDamage)}でした。` +
    `同じ雨が何も対策しなかった流域に降った場合の被害額${formatJpy(baseline)}と比べると、` +
    comparison
  )
}

function floodEventStats(event = {}) {
  if (event.category !== 'flood' && event.metric !== 'annual_flood_damage_jpy') return null
  const current = toNumber(event.value)
  const baseline = toNumber(event.baselineValue)
  const explicitDiff = Number(event.diffFromBaseline)
  return {
    current,
    baseline,
    reduction: Number.isFinite(explicitDiff) ? explicitDiff : baseline - current,
  }
}

function formatJpy(value, lang = 'ja') {
  const amount = toNumber(value)
  if (lang === 'en') return `¥${Math.round(amount).toLocaleString('en-US')}`
  if (amount >= 100_000_000) return `約${(amount / 100_000_000).toFixed(1)}億円`
  if (amount >= 10_000) return `約${Math.round(amount / 10_000).toLocaleString()}万円`
  return `約${Math.round(amount).toLocaleString()}円`
}

function formatNumber(value) {
  return Math.round(toNumber(value)).toLocaleString()
}

function toNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}
