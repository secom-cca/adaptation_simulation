import React, { useEffect, useMemo, useRef } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTranslation } from '../contexts/LanguageContext.jsx'
import { climateScenarioLabel } from '../data/climateScenarios.js'
import { buildYearSnapshots, finalScores, round1 } from '../data/resultScores.js'
import DecisionPathwayMap from './DecisionPathwayPage.jsx'
import ResultTabs from '../components/ResultTabs/ResultTabs.jsx'
import s from './EndingPage.module.css'

const API = import.meta.env.VITE_API_BASE || '/api'
const METRICS = [
  { key: 'flood', titleKey: 'ending.metric.flood', score: 'floodScore', value: 'floodDamageJpy' },
  { key: 'crop', titleKey: 'ending.metric.crop', score: 'cropScore', value: 'cropYield' },
  { key: 'eco', titleKey: 'ending.metric.eco', score: 'ecosystemScore', value: 'ecosystemLevel' },
]

function fmtValue(metric, value, lang = 'ja') {
  const n = Number(value) || 0
  return metric.key === 'flood' ? (lang === 'ja' ? `${Math.round(n).toLocaleString()} 円` : `¥${Math.round(n).toLocaleString('en-US')}`) : round1(n).toLocaleString()
}
function comparisonPayload({ userName, mode, rcpValue, history, currentClimateHistory, policyHistory, modelOverrides }) {
  const snapshots = buildYearSnapshots(history, currentClimateHistory)
  const summary = finalScores(history, currentClimateHistory)
  const payload = { user_name: userName || 'Guest', mode, rcp_scenario: String(rcpValue), model_overrides: modelOverrides ?? {}, total_score: round1(summary.totalScore), flood_damage_score: round1(summary.floodScore), crop_production_score: round1(summary.cropScore), ecosystem_score: round1(summary.ecosystemScore) }
  snapshots.forEach(x => { payload[`metrics_${x.year}`] = x.metrics; payload[`scores_${x.year}`] = { flood_damage_score: round1(x.scores.floodScore), crop_production_score: round1(x.scores.cropScore), ecosystem_score: round1(x.scores.ecosystemScore), total_score: round1(x.scores.totalScore) } })
  policyHistory.slice(0, 3).forEach((entry, i) => { payload[`turn_${i + 1}_policy_points`] = entry.sliders || {} })
  return payload
}

function MetricSection({ metric, player, rcp, scenarioLabel, t, lang }) {
  const data = player.map((x, i) => ({ year: String(x.year), rcp: Number(rcp[i]?.metrics?.[metric.value]) || 0, player: Number(x.metrics[metric.value]) || 0 }))
  return <section className={`${s.metricSection} ${metric.key === 'flood' ? s.metricWide : ''}`}>
    <h2>{t(metric.titleKey)}</h2>
    <div className={s.chartPanel}><ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -12 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="year" /><YAxis domain={[0, 'auto']} tickFormatter={v => metric.key === 'flood' ? `${Math.round(v / 1000000)}M` : v} />
        <Tooltip formatter={v => fmtValue(metric, v, lang)} /><Legend />
        <Bar name={`${scenarioLabel} · ${t('ending.baseline')}`} dataKey="rcp" fill="#a98a64" radius={[5, 5, 0, 0]} /><Bar name={t('ending.yours')} dataKey="player" fill="#3d6b8f" radius={[5, 5, 0, 0]} />
      </BarChart>
    </ResponsiveContainer></div>
    <div className={s.actualTable}>
      <div className={s.actualHeader}><strong>{t('ending.score')}</strong>{player.map(x => <strong key={x.year}>{x.year}</strong>)}</div>
      {[[`${scenarioLabel} · ${t('ending.baseline')}`, rcp], [t('ending.yours'), player]].map(([label, rows]) => <div className={s.actualRow} key={label}><span>{label}</span>{rows.map(x => <span key={x.year}>{round1(x.scores[metric.score])}</span>)}</div>)}
    </div>
  </section>
}

export default function EndingPage({ sim, onOpenSurvey, onRetryExport, onSelectResultPage }) {
  const { t, lang } = useTranslation()
  const { history = [], baselineHistory = [], currentClimateHistory = [], userName, mode, rcpValue, policyHistory = [], exportDone, exportError, exportFilename, modelOverrides } = sim.gameState
  const scenarioLabel = climateScenarioLabel(rcpValue) + (rcpValue === 'composite' ? (lang === 'ja' ? '（複合）' : ' (combined)') : '')
  const saved = useRef(false)
  const player = useMemo(() => buildYearSnapshots(history, currentClimateHistory), [history, currentClimateHistory])
  const rcp = useMemo(() => buildYearSnapshots(baselineHistory, currentClimateHistory), [baselineHistory, currentClimateHistory])
  useEffect(() => {
    if (!history.length || saved.current) return
    saved.current = true
    fetch(`${API}/comparison-results`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(comparisonPayload({ userName, mode, rcpValue, history, currentClimateHistory, policyHistory, modelOverrides })) }).catch(() => {})
  }, [history, currentClimateHistory, mode, policyHistory, rcpValue, userName, modelOverrides])
  return <div className={s.page}>
    <ResultTabs active="ending" onSelect={onSelectResultPage} onOpenSurvey={onOpenSurvey} />
    <div className={s.content}>
    <div className={s.resultHeading}><div><div className={s.yearTag}>{t('ending.kicker')}</div><h1 className={s.headline}>{t('ending.headline').replace('{name}', userName || 'Guest')}</h1></div></div>
    <p className={s.methodNote}>{t('ending.method')}</p>
    <div className={s.metricsLayout}>{METRICS.map(metric => <MetricSection key={metric.key} metric={metric} player={player} rcp={rcp} scenarioLabel={scenarioLabel} t={t} lang={lang} />)}</div>
    <DecisionPathwayMap policyHistory={policyHistory} userName={userName || 'Guest'} />
    {exportError && <button type="button" className={s.saveLogBtn} onClick={() => onRetryExport?.()}>{t('ending.export.retry')}</button>}{exportDone && !exportError && exportFilename && <p className={s.exportNote}>{t('ending.export.done')} ({exportFilename})</p>}
    <p className={s.exportNote}>{t('ending.export.hint')}</p>
  </div></div>
}
