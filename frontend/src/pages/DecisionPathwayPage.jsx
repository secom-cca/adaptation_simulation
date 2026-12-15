import React, { useId, useMemo } from 'react'
import { POLICY_MANA_RULES, POLICY_POINT_KEYS } from '../data/budget.js'
import s from './DecisionPathwayPage.module.css'
import { useTranslation } from '../contexts/LanguageContext.jsx'

const POLICY_COLORS = {
  planting_trees_amount: '#2f7d62',
  house_migration_amount: '#d26a4a',
  dam_levee_construction_cost: '#3478a8',
  paddy_dam_construction_cost: '#37a6a0',
  agricultural_RnD_cost: '#d19b32',
  capacity_building_cost: '#8065ad',
}

const MAP = {
  width: 1320,
  height: 228,
  labelX: 34,
  lineStart: 340,
  lineEnd: 1180,
  yearX: [340, 620, 900, 1180],
  firstLaneY: 58,
  laneGap: 30,
}

function pointValue(entry, key) {
  return Math.max(0, Math.round(Number(entry?.sliders?.[key]) || 0))
}

function periodLabel(entry, index) {
  const start = Number(entry?.year)
  const fallback = 2026 + index * 25
  const year = Number.isFinite(start) ? start : fallback
  return `${year}–${year + 24}`
}

export default function DecisionPathwayMap({ policyHistory = [], userName = 'Guest', showHeading = true }) {
  const { t, lang } = useTranslation()
  const mapId = useId().replaceAll(':', '')
  const titleId = `pathway-title-${mapId}`
  const descriptionId = `pathway-desc-${mapId}`
  const turns = useMemo(() => Array.from({ length: 3 }, (_, index) => policyHistory[index] ?? null), [policyHistory])
  const turnTotals = useMemo(
    () => turns.map(entry => POLICY_POINT_KEYS.reduce((sum, key) => sum + pointValue(entry, key), 0)),
    [turns],
  )
  const policyTotals = useMemo(
    () => POLICY_POINT_KEYS.map(key => turns.reduce((sum, entry) => sum + pointValue(entry, key), 0)),
    [turns],
  )

  return (
    <div className={s.embedded}>
        <section className={s.mapCard}>
          {showHeading && <div className={s.mapHeading}>
            <div><span>{t('ending.pathway.eyebrow')}</span><h2>{t('ending.pathway.title').replace('{name}', userName || 'Guest')}</h2></div>
          </div>}
          <div className={s.mapScroller} tabIndex="0" aria-label={lang === 'ja' ? '政策経路図。横方向にスクロールできます' : 'Policy pathway map. Scroll horizontally to view.'}>
            <svg className={s.map} viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="img" aria-labelledby={`${titleId} ${descriptionId}`}>
              <title id={titleId}>{lang === 'ja' ? '2026年から2100年までの政策投資メトロマップ' : 'Policy investment pathway map, 2026–2100'}</title>
              <desc id={descriptionId}>{lang === 'ja' ? '6つの政策分野について、各期間の投資ポイントを路線の太さとして示しています。' : 'Line thickness shows investment points for each period across six policy areas.'}</desc>

              <text x={MAP.labelX} y="28" className={s.svgCaption}>{t('ending.pathway.area')}</text>
              <text x="1259" y="28" textAnchor="middle" className={s.svgCaption}>{t('ending.pathway.total')}</text>

              {MAP.yearX.map(x => <line key={x} x1={x} y1="41" x2={x} y2="216" className={s.turnGuide} />)}

              {turns.map((entry, index) => {
                const x = (MAP.yearX[index] + MAP.yearX[index + 1]) / 2
                return (
                  <g key={index}>
                    <text x={x} y="16" textAnchor="middle" className={s.periodTitle}>{periodLabel(entry, index)}</text>
                    <text x={x} y="32" textAnchor="middle" className={s.turnTotalText}>{t('ending.pathway.periodTotal').replace('{n}', turnTotals[index])}</text>
                  </g>
                )
              })}

              {POLICY_POINT_KEYS.map((key, policyIndex) => {
                const y = MAP.firstLaneY + policyIndex * MAP.laneGap
                const color = POLICY_COLORS[key]
                const total = policyTotals[policyIndex]
                return (
                  <g key={key}>
                    <line x1={MAP.lineStart} y1={y} x2={MAP.lineEnd} y2={y} className={s.routeBase} />
                    <text x={MAP.labelX} y={y} dominantBaseline="central" className={s.policyLabel}>{POLICY_MANA_RULES[key]?.[lang === 'ja' ? 'labelJa' : 'labelEn'] || key}</text>
                    <rect x="1216" y={y - 13} width="86" height="26" rx="13" fill={color} className={s.policyTotalPill} />
                    <text x="1259" y={y + 6} textAnchor="middle" className={s.policyTotalText}>{total} pt</text>

                    {turns.map((entry, turnIndex) => {
                      const points = pointValue(entry, key)
                      const x1 = MAP.yearX[turnIndex]
                      const x2 = MAP.yearX[turnIndex + 1]
                      const centerX = (x1 + x2) / 2
                      const active = points > 0
                      return (
                        <g key={turnIndex}>
                          <line
                            x1={x1 + 9}
                            y1={y}
                            x2={x2 - 9}
                            y2={y}
                            stroke={active ? color : '#cbd3d8'}
                            strokeWidth={active ? 4 + Math.min(points, 10) * 2.2 : 3}
                            className={active ? s.investmentEdge : s.emptyEdge}
                          />
                          <rect x={centerX - 19} y={y - 13} width="38" height="26" rx="13" fill="white" stroke={active ? color : '#b7c0c6'} className={s.edgeLabelPill} />
                          <text x={centerX} y={y + 5} textAnchor="middle" fill={active ? color : '#8a969e'} className={s.edgeLabel}>{points} pt</text>
                        </g>
                      )
                    })}
                    {MAP.yearX.map((x, index) => (
                      <circle key={index} cx={x} cy={y} r="7" fill="white" stroke={color} className={s.fixedStation} />
                    ))}
                  </g>
                )
              })}
            </svg>
          </div>
        </section>
    </div>
  )
}
