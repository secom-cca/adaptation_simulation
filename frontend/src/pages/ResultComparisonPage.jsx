import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from '../contexts/LanguageContext.jsx'
import { climateScenarioLabel } from '../data/climateScenarios.js'
import { buildYearSnapshots, round1 } from '../data/resultScores.js'
import DecisionPathwayMap from './DecisionPathwayPage.jsx'
import s from './ResultComparisonPage.module.css'
import ResultTabs from '../components/ResultTabs/ResultTabs.jsx'

const API = import.meta.env.VITE_API_BASE || '/api'
// Keep results from the temporary formula separate from the restored ranking.
const INCOMPATIBLE_MODEL_VERSION = 'ecosystem-v2'
const METRICS = [
  { key: 'flood', labelJa: '洪水被害', labelEn: 'Flood Damage', value: 'floodDamageJpy', unitJa: '25年累計', unitEn: '25-year total', lowerIsBetter: true },
  { key: 'crop', labelJa: '農作物生産高', labelEn: 'Crop Production', value: 'cropYield', unitJa: '25年平均', unitEn: '25-year average', lowerIsBetter: false },
  { key: 'eco', labelJa: '生態系', labelEn: 'Ecosystem', value: 'ecosystemLevel', unitJa: '25年平均', unitEn: '25-year average', lowerIsBetter: false },
]
function objectValue(value) {
  if (value && typeof value === 'object') return value
  try { return JSON.parse(String(value).replaceAll("'", '"')) } catch { return {} }
}
function hasCustomParameters(overrides) {
  const values = objectValue(overrides)
  return values != null && typeof values === 'object' && !Array.isArray(values) && Object.keys(values).length > 0
}
function displayValue(metric, value, lang) {
  const number = Number(value) || 0
  return metric.key === 'flood' ? (lang === 'ja' ? `${Math.round(number).toLocaleString()} 円` : `¥${Math.round(number).toLocaleString('en-US')}`) : round1(number).toLocaleString()
}

export default function ResultComparisonPage({ sim, onSelectResultPage, onOpenSurvey }) {
  const { t, lang } = useTranslation()
  const { history = [], currentClimateHistory = [], policyHistory = [], userName, rcpValue } = sim.gameState
  const [sort, setSort] = useState({ key: 'flood', direction: 'asc' })
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [selectedParticipant, setSelectedParticipant] = useState(null)
  const pathwayDialog = useRef(null)
  const pathwayTrigger = useRef(null)
  const scenarioId = String(rcpValue)
  const scenarioLabel = rcpValue === 'composite' ? (lang === 'ja' ? '複合シナリオ' : 'Composite scenario') : climateScenarioLabel(rcpValue)
  const snapshots = useMemo(() => buildYearSnapshots(history, currentClimateHistory), [history, currentClimateHistory])
  const own = {
    name: userName || 'Guest',
    metrics: snapshots.find(x => Number(x.year) === 2100)?.metrics ?? {},
    policyHistory,
    customModel: hasCustomParameters(sim.gameState.modelOverrides),
    isPlayer: true,
  }

  useEffect(() => {
    const dialog = pathwayDialog.current
    if (selectedParticipant && dialog && !dialog.open) dialog.showModal()
  }, [selectedParticipant])

  function openPathway(event, participant) {
    pathwayTrigger.current = event.currentTarget
    setSelectedParticipant(participant)
  }

  function clearPathway() {
    setSelectedParticipant(null)
    pathwayTrigger.current?.focus({ preventScroll: true })
    pathwayTrigger.current = null
  }

  useEffect(() => {
    let cancelled = false
    fetch(`${API}/comparison-results`).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(rows => {
      if (!cancelled) setGroups(rows.filter(row => String(row.rcp_scenario ?? '4.5') === scenarioId && row.model_version !== INCOMPATIBLE_MODEL_VERSION).map(row => ({
        name: row.user_name || 'Group',
        metrics: objectValue(row.metrics_2100),
        customModel: hasCustomParameters(row.model_overrides),
        policyHistory: [
          { year: 2026, sliders: objectValue(row.turn_1_policy_points) },
          { year: 2051, sliders: objectValue(row.turn_2_policy_points) },
          { year: 2076, sliders: objectValue(row.turn_3_policy_points) },
        ],
      })))
    }).catch(() => !cancelled && setError(true)).finally(() => !cancelled && setLoading(false))
    return () => { cancelled = true }
  }, [scenarioId])

  const participants = useMemo(() => {
    const rows = [...groups.filter(row => row.name !== own.name), own]
    const metric = METRICS.find(item => item.key === sort.key) ?? METRICS[0]
    rows.sort((a, b) => {
      const av = Number(a.metrics?.[metric.value]) || 0
      const bv = Number(b.metrics?.[metric.value]) || 0
      return sort.direction === 'asc' ? av - bv : bv - av
    })
    return rows.map((row, index) => ({ ...row, rank: index + 1 }))
  }, [groups, own.name, snapshots, sort])

  function changeSort(metric) {
    setSort(previous => previous.key === metric.key
      ? { key: metric.key, direction: previous.direction === 'asc' ? 'desc' : 'asc' }
      : { key: metric.key, direction: metric.lowerIsBetter ? 'asc' : 'desc' })
  }

  function sortMark(metric) {
    if (sort.key !== metric.key) return '↕'
    return sort.direction === 'asc' ? '↑' : '↓'
  }

  return <div className={s.page}><ResultTabs active="comparison" onSelect={onSelectResultPage} onOpenSurvey={onOpenSurvey} /><div className={s.content}>
    <div className={s.header}><div><div className={s.kicker}>RESULTS</div><h1>{lang === 'ja' ? '参加者結果' : 'Participant Results'}</h1><p>{lang === 'ja' ? `${scenarioLabel}を選んだ参加者だけを対象に、2100年の3項目を一覧表示します。項目名で並び替え、参加者の行を押すとメトロマップが開きます。` : `This table shows the three 2100 outcomes for participants who selected ${scenarioLabel}. Sort by a metric or select a participant to open their pathway map.`}</p></div></div>
    {loading && <div className={s.notice}>{t('comparison.loading')}</div>}{error && <div className={s.notice}>{t('comparison.error')}</div>}
    <div className={s.groupCard}><div className={s.sectionTitle}>{lang === 'ja' ? '2100年の結果' : 'Results in 2100'}</div><div className={s.participantTable}>
      <div className={s.participantHeader}><span>{lang === 'ja' ? '参加者' : 'Participant'}</span><span>{lang === 'ja' ? '順位' : 'Rank'}</span>{METRICS.map(metric => <button key={metric.key} type="button" className={sort.key === metric.key ? s.sortActive : s.sortButton} onClick={() => changeSort(metric)}>{metric[lang === 'ja' ? 'labelJa' : 'labelEn']}<small>{metric[lang === 'ja' ? 'unitJa' : 'unitEn']}</small><b>{sortMark(metric)}</b></button>)}</div>
      {participants.map(row => (
        <button type="button" className={`${s.participantRow} ${row.isPlayer ? s.player : ''}`} key={row.name}
          onClick={event => openPathway(event, row)} aria-haspopup="dialog"
          aria-describedby={row.customModel ? 'custom-model-ranking-note' : undefined}>
          <strong>{row.name} <small>{lang === 'ja' ? `（${row.rank}位）` : `(#${row.rank})`}</small>
            <em>{lang === 'ja' ? 'メトロマップを見る' : 'View pathway map'}</em>
          </strong>
          <span>{lang === 'ja' ? `${row.rank}位` : `#${row.rank}`}{row.customModel && <sup aria-hidden="true"> *</sup>}</span>
          {METRICS.map(metric => <span key={metric.key}>{displayValue(metric, row.metrics?.[metric.value], lang)}</span>)}
        </button>
      ))}
    </div>
    {participants.some(row => row.customModel) && <p id="custom-model-ranking-note" className={s.customNote}>{lang === 'ja' ? '* モデルパラメータを変更して実施した参加者' : '* Participant changed the model parameters'}</p>}
    </div>
    <dialog
      ref={pathwayDialog}
      className={s.pathwayDialog}
      aria-labelledby="participant-pathway-title"
      onClose={clearPathway}
      onClick={event => {
        if (event.target === event.currentTarget) event.currentTarget.close()
      }}
    >
      {selectedParticipant && <div className={s.pathwayDialogBody}>
        <header className={s.pathwayDialogHeader}>
          <h2 id="participant-pathway-title">{t('ending.pathway.title').replace('{name}', () => selectedParticipant.name)}</h2>
          <button type="button" onClick={() => pathwayDialog.current?.close()} autoFocus>
            {lang === 'ja' ? '閉じる' : 'Close'}
          </button>
        </header>
        <DecisionPathwayMap policyHistory={selectedParticipant.policyHistory} showHeading={false} />
      </div>}
    </dialog>
  </div></div>
}
