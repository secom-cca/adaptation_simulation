import React, { useEffect, useMemo, useState } from 'react'
import {
  CartesianGrid, Label, ResponsiveContainer, Scatter, ScatterChart,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { fmtY } from '../../data/indicators.js'
import s from './DetailPanel.module.css'

const METRICS = {
  floodDamageJpy: {
    ja: '洪水被害（25年累計）', en: 'Flood damage (25-year total)', betterJa: '少ないほど良い', betterEn: 'lower is better',
  },
  cropYield: {
    ja: '食糧生産（25年平均）', en: 'Crop production (25-year average)', betterJa: '多いほど良い', betterEn: 'higher is better',
  },
  ecosystemLevel: {
    ja: '生態系（25年平均）', en: 'Ecosystem (25-year average)', betterJa: '高いほど良い', betterEn: 'higher is better',
  },
  budgetCapacity: {
    ja: '政策予算余力（25年平均）', en: 'Policy capacity (25-year average)', betterJa: '多いほど良い', betterEn: 'higher is better',
  },
}

const POLICY_META = {
  planting_trees_amount: { ja: '植林・森林保全', en: 'Forest restoration', color: '#4a8c5c' },
  house_migration_amount: { ja: '住宅移転', en: 'Home relocation', color: '#a75d6a' },
  dam_levee_construction_cost: { ja: '堤防・河川改修', en: 'Levees / river works', color: '#3d6b8f' },
  paddy_dam_construction_cost: { ja: '田んぼダム', en: 'Paddy-field storage', color: '#4f9296' },
  capacity_building_cost: { ja: '防災訓練', en: 'Preparedness training', color: '#8c7a3d' },
  agricultural_RnD_cost: { ja: '農業R&D', en: 'Agricultural R&D', color: '#c08a36' },
}

const MANA_JPY_PER_YEAR = 20_000_000
const TURN_YEARS = 25

function mean(rows, key) {
  return rows.length ? rows.reduce((sum, row) => sum + (Number(row[key]) || 0), 0) / rows.length : 0
}

function formatChartValue(value, lang) {
  if (lang === 'ja') return fmtY(value)
  if (typeof value !== 'number') return value
  const abs = Math.abs(value)
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return value.toFixed(1)
}

function summarizePlayer(history) {
  const rows = history.slice(-25)
  return {
    floodDamageJpy: rows.reduce((sum, row) => sum + (Number(row['Flood Damage JPY']) || 0), 0),
    cropYield: mean(rows, 'Crop Yield'),
    ecosystemLevel: mean(rows, 'Ecosystem Level'),
    budgetCapacity: mean(rows, 'available_budget_mana'),
  }
}

function playerAllocations(policyHistory) {
  return Object.fromEntries(policyHistory.map(entry => [
    String((Number(entry.year) || 2026) + 24),
    Object.fromEntries(Object.keys(POLICY_META).map(key => [key, Number(entry.sliders?.[key]) || 0])),
  ]))
}

function cumulativePolicyPoints(allocations, checkpoint, policyKey) {
  return Object.entries(allocations ?? {})
    .filter(([period]) => Number(period) <= checkpoint)
    .reduce((sum, [, allocation]) => sum + (Number(allocation[policyKey]) || 0), 0)
}

function policyColor(baseColor, value, maxValue) {
  if (!value || !maxValue) return '#d8d4cf'
  const intensity = 0.2 + 0.8 * Math.min(1, value / maxValue)
  const base = baseColor.match(/[a-f\d]{2}/gi).map(part => parseInt(part, 16))
  const mixed = base.map(channel => Math.round(255 + (channel - 255) * intensity))
  return `rgb(${mixed.join(', ')})`
}

function valueDomain(points, metricKey, composite) {
  const values = points.flatMap(point => {
    const candidates = [point[metricKey]]
    if (composite) candidates.push(point.scenario19?.[metricKey], point.scenario85?.[metricKey])
    return candidates.filter(Number.isFinite)
  })
  if (!values.length) return [0, 1]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const padding = Math.max((max - min) * 0.06, Math.abs(max || 1) * 0.01)
  return [min - padding, max + padding]
}

function UncertaintyOverlay({ points, xKey, yKey, xDomain, yDomain, size }) {
  if (!size.width || !size.height) return null
  const plot = { left: 76, right: 18, top: 12, bottom: 64 }
  const width = Math.max(1, size.width - plot.left - plot.right)
  const height = Math.max(1, size.height - plot.top - plot.bottom)
  const xScale = value => plot.left + ((value - xDomain[0]) / (xDomain[1] - xDomain[0])) * width
  const yScale = value => plot.top + height - ((value - yDomain[0]) / (yDomain[1] - yDomain[0])) * height

  return (
    <svg className={s.uncertaintyOverlay} width={size.width} height={size.height} aria-hidden="true">
      {points.map(point => {
        if (!point.scenario19 || !point.scenario85) return null
        return <g key={point.key}>
          <line
            x1={xScale(point.scenario19[xKey])}
            y1={yScale(point.scenario19[yKey])}
            x2={xScale(point.scenario85[xKey])}
            y2={yScale(point.scenario85[yKey])}
            stroke={point.color}
            strokeWidth={point.isPlayer ? 2.2 : 1}
            strokeOpacity={point.isPlayer ? 0.72 : 0.14}
          />
          {point.isPlayer && <>
            <circle cx={xScale(point.scenario19[xKey])} cy={yScale(point.scenario19[yKey])} r="3" fill={point.color} fillOpacity="0.75" />
            <circle cx={xScale(point.scenario85[xKey])} cy={yScale(point.scenario85[yKey])} r="3" fill={point.color} fillOpacity="0.75" />
          </>}
        </g>
      })}
    </svg>
  )
}

function formatInvestment(totalPoints, lang) {
  const total = totalPoints * MANA_JPY_PER_YEAR * TURN_YEARS
  if (lang === 'ja') return `${(total / 100_000_000).toLocaleString(undefined, { maximumFractionDigits: 1 })}億円`
  return `¥${total.toLocaleString('en-US')}`
}

function InvestmentDetails({ allocations = {}, checkpoint, lang }) {
  const turns = Object.entries(allocations)
    .filter(([period]) => Number(period) <= checkpoint)
    .sort(([a], [b]) => Number(a) - Number(b))
  const policies = Object.entries(POLICY_META).map(([key, meta]) => {
    const values = turns.map(([, allocation]) => Number(allocation[key]) || 0)
    return { key, meta, values, total: values.reduce((sum, value) => sum + value, 0) }
  }).filter(policy => policy.total > 0)

  if (!policies.length) return <span>{lang === 'ja' ? '投資なし' : 'No policy investment'}</span>
  return (
    <div className={s.investmentList}>
      <b>{lang === 'ja' ? '実施した対策' : 'Policy investments'}</b>
      {policies.map(policy => (
        <div key={policy.key} className={s.investmentRow}>
          <span><i style={{ background: policy.meta.color }} />{lang === 'ja' ? policy.meta.ja : policy.meta.en}</span>
          <strong>{formatInvestment(policy.total, lang)}</strong>
          <small>{policy.values.map((value, index) => `T${index + 1}: ${value} pt`).join(' · ')}</small>
        </div>
      ))}
      <small>{lang === 'ja' ? '1 pt = 年2,000万円を25年間' : '1 pt = ¥20M/year for 25 years'}</small>
    </div>
  )
}

function PointShape({ cx, cy, payload }) {
  if (payload.isPlayer) {
    return (
      <g>
        <circle cx={cx} cy={cy} r="9" fill="rgba(224,82,82,0.18)" />
        <circle cx={cx} cy={cy} r="5.5" fill={payload.color} stroke="#fff" strokeWidth="2" />
      </g>
    )
  }
  return <circle cx={cx} cy={cy} r="3.5" fill={payload.color} fillOpacity="0.62" stroke="#fff" strokeWidth="0.75" />
}

export default function TradeoffScatter({ history, sensitivityHistories = {}, policyHistory = [], year, rcpValue, lang }) {
  const [xKey, setXKey] = useState('floodDamageJpy')
  const [yKey, setYKey] = useState('cropYield')
  const [colorPolicy, setColorPolicy] = useState('planting_trees_amount')
  const [benchmarks, setBenchmarks] = useState(null)
  const [chartSize, setChartSize] = useState({ width: 0, height: 0 })
  const checkpoint = Math.min(2100, year - 1)
  const composite = rcpValue === 'composite'
  const selectedRcp = composite ? '4.5' : String(Number(rcpValue))

  useEffect(() => {
    let active = true
    import('../../data/tradeoff_benchmarks.json').then(module => {
      if (active) setBenchmarks(module.default)
    })
    return () => { active = false }
  }, [])

  const points = useMemo(() => {
    if (!history.length || !benchmarks) return []
    const periodKey = String(checkpoint)
    const strategies = benchmarks.strategies.filter(strategy => strategy.scenarios?.[selectedRcp]?.periods?.[periodKey])
    const maxInvestment = Math.max(
      1,
      ...strategies.map(strategy => cumulativePolicyPoints(strategy.scenarios[selectedRcp].allocations, checkpoint, colorPolicy)),
    )
    const references = strategies
      .map(strategy => ({
        ...strategy.scenarios[selectedRcp].periods[periodKey],
        key: strategy.key,
        label: lang === 'ja' ? strategy.labelJa : strategy.labelEn,
        color: policyColor(
          POLICY_META[colorPolicy].color,
          cumulativePolicyPoints(strategy.scenarios[selectedRcp].allocations, checkpoint, colorPolicy),
          maxInvestment,
        ),
        colorValue: cumulativePolicyPoints(strategy.scenarios[selectedRcp].allocations, checkpoint, colorPolicy),
        colorMax: maxInvestment,
        allocations: strategy.scenarios[selectedRcp].allocations,
        scenario19: composite ? strategy.scenarios['1.9'].periods[periodKey] : null,
        scenario85: composite ? strategy.scenarios['8.5'].periods[periodKey] : null,
        isPlayer: false,
      }))
    return [
      ...references,
      {
        ...summarizePlayer(history),
        key: 'player',
        label: lang === 'ja' ? 'あなたの選択' : 'Your choices',
        color: '#e05252',
        allocations: playerAllocations(policyHistory),
        scenario19: composite ? summarizePlayer(sensitivityHistories[1.9] ?? []) : null,
        scenario85: composite ? summarizePlayer(sensitivityHistories[8.5] ?? []) : null,
        isPlayer: true,
      },
    ]
  }, [benchmarks, checkpoint, colorPolicy, composite, history, lang, policyHistory, selectedRcp, sensitivityHistories])

  if (!history.length) {
    return <div className={s.empty}>{lang === 'ja' ? '最初の25年間を進めると比較できます。' : 'Complete the first 25-year turn to compare choices.'}</div>
  }
  if (!benchmarks) {
    return <div className={s.empty}>{lang === 'ja' ? '比較案を読み込み中…' : 'Loading reference pathways…'}</div>
  }

  const xMetric = METRICS[xKey]
  const yMetric = METRICS[yKey]
  const local = metric => lang === 'ja' ? metric.ja : metric.en
  const direction = metric => lang === 'ja' ? metric.betterJa : metric.betterEn
  const formatValue = value => formatChartValue(value, lang)
  const xDomain = valueDomain(points, xKey, composite)
  const yDomain = valueDomain(points, yKey, composite)

  return (
    <div className={s.tradeoffPanel}>
      <div className={s.scatterControls}>
        <label>
          <span>{lang === 'ja' ? '横軸' : 'X axis'}</span>
          <select value={xKey} onChange={event => setXKey(event.target.value)}>
            {Object.entries(METRICS).map(([key, metric]) => <option key={key} value={key}>{local(metric)}</option>)}
          </select>
        </label>
        <label>
          <span>{lang === 'ja' ? '色分け' : 'Color by'}</span>
          <select value={colorPolicy} onChange={event => setColorPolicy(event.target.value)}>
            {Object.entries(POLICY_META).map(([key, meta]) => <option key={key} value={key}>{lang === 'ja' ? meta.ja : meta.en}</option>)}
          </select>
        </label>
        <label>
          <span>{lang === 'ja' ? '縦軸' : 'Y axis'}</span>
          <select value={yKey} onChange={event => setYKey(event.target.value)}>
            {Object.entries(METRICS).map(([key, metric]) => <option key={key} value={key}>{local(metric)}</option>)}
          </select>
        </label>
        <p>{local(xMetric)}: {direction(xMetric)} ／ {local(yMetric)}: {direction(yMetric)}</p>
      </div>
      <div className={s.scatterChartWrap}>
        {composite && <UncertaintyOverlay points={points} xKey={xKey} yKey={yKey} xDomain={xDomain} yDomain={yDomain} size={chartSize} />}
        <ResponsiveContainer width="100%" height="100%" onResize={(width, height) => setChartSize({ width, height })}>
          <ScatterChart margin={{ top: 12, right: 18, bottom: 34, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.08)" />
            <XAxis type="number" dataKey={xKey} tickFormatter={formatValue} tick={{ fontSize: 10 }} domain={xDomain} allowDataOverflow>
              <Label value={local(xMetric)} position="insideBottom" offset={-22} style={{ fontSize: 10, fill: '#777' }} />
            </XAxis>
            <YAxis type="number" dataKey={yKey} tickFormatter={formatValue} tick={{ fontSize: 10 }} width={66} domain={yDomain} allowDataOverflow>
              <Label value={local(yMetric)} angle={-90} position="insideLeft" offset={18} style={{ fontSize: 10, fill: '#777' }} />
            </YAxis>
            <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ payload }) => {
              const point = payload?.[0]?.payload
              if (!point) return null
              return <div className={s.scatterTooltip}>
                <strong>{point.label}</strong>
                <span>{local(xMetric)}: {formatValue(point[xKey])}</span>
                <span>{local(yMetric)}: {formatValue(point[yKey])}</span>
                {composite && <div className={s.scenarioValues}>
                  <b>RCP1.9</b><span>{formatValue(point.scenario19[xKey])} / {formatValue(point.scenario19[yKey])}</span>
                  <b>RCP4.5</b><span>{formatValue(point[xKey])} / {formatValue(point[yKey])}</span>
                  <b>RCP8.5</b><span>{formatValue(point.scenario85[xKey])} / {formatValue(point.scenario85[yKey])}</span>
                </div>}
                <InvestmentDetails allocations={point.allocations} checkpoint={checkpoint} lang={lang} />
              </div>
            }} />
            <Scatter data={points} shape={<PointShape />} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <div className={s.scatterLegend}>
        <strong>{lang === 'ja' ? `${benchmarks.strategyCount}通りの参照案` : `${benchmarks.strategyCount} reference pathways`}</strong>
        <span><i style={{ background: '#e05252' }} />{lang === 'ja' ? 'あなたの選択' : 'Your choices'}</span>
        {composite && <span><i className={s.rangeLegend} />{lang === 'ja' ? '線: RCP1.9 → 8.5 ／ 点: RCP4.5' : 'Line: RCP1.9 → 8.5 / dot: RCP4.5'}</span>}
        <span className={s.colorScale}><i style={{ background: `linear-gradient(90deg, #d8d4cf, ${POLICY_META[colorPolicy].color})` }} />0 → {lang === 'ja' ? '投資大' : 'high investment'}: {lang === 'ja' ? POLICY_META[colorPolicy].ja : POLICY_META[colorPolicy].en}</span>
      </div>
      <p className={s.benchmarkNote}>
        {lang === 'ja'
          ? `参照案は通常モデルで、各ターンの利用可能予算と政策上限を反映しています（比較期間: ${checkpoint - 24}–${checkpoint}年）。${composite ? '線の両端がRCP1.9と8.5、中心点がRCP4.5です。' : `選択中のRCP${selectedRcp}を表示しています。`} 色が濃いほど、選択した対策への累積投資が大きい案です。`
          : `Reference pathways use the standard model and respect each turn's available budget and policy caps (${checkpoint - 24}–${checkpoint}). ${composite ? 'Line endpoints are RCP1.9 and 8.5; the center dot is RCP4.5.' : `Showing the selected RCP${selectedRcp}.`} Darker markers indicate more cumulative investment in the selected policy.`}
      </p>
    </div>
  )
}
