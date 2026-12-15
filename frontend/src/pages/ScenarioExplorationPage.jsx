import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import s from './ScenarioExplorationPage.module.css'
import ResultTabs from '../components/ResultTabs/ResultTabs.jsx'
import { useTranslation } from '../contexts/LanguageContext.jsx'
import { POLICY_MANA_RULES } from '../data/budget.js'
import { climateScenarioLabel } from '../data/climateScenarios.js'
import DecisionPathwayMap from './DecisionPathwayPage.jsx'

const PACKAGE_NAMES_EN = {
  '投資なし': 'No investment', '自然基盤重視': 'Nature-based', '堤防・移転重視': 'Levees and relocation',
  '分散型治水重視': 'Distributed flood control', '住宅移転重視': 'Relocation-first', '農業適応重視': 'Agricultural adaptation',
  '森林再生重視': 'Forest restoration', '河川防御重視': 'River defenses', '治水均衡型': 'Balanced flood control', '総合均衡型': 'Overall balance',
}
const REPRESENTATIVE_LABELS_EN = {
  balanced: 'Best overall balance', flood: 'Lowest flood damage', crop: 'Highest crop production', ecosystem: 'Highest ecosystem score', cost: 'Lowest public spending',
}

const API = import.meta.env.VITE_API_BASE || '/api'
const CHART_METRICS = [
  { key: 'flood_damage_jpy', labelJa: '洪水被害（75年累計）', labelEn: 'Flood damage (75-year total)', axisJa: '洪水被害（億円）', axisEn: 'Flood damage (¥100M)', scale: value => Number(value || 0) / 100_000_000, digits: 1 },
  { key: 'crop_yield', labelJa: '農作物生産高（75年平均）', labelEn: 'Crop production (75-year average)', axisJa: '農作物生産高（kg/ha）', axisEn: 'Crop production (kg/ha)', scale: value => Number(value || 0), digits: 0 },
  { key: 'ecosystem_level', labelJa: '生態系（75年平均）', labelEn: 'Ecosystem (75-year average)', axisJa: '生態系（%）', axisEn: 'Ecosystem (%)', scale: value => Number(value || 0), digits: 1 },
  { key: 'public_cost_jpy', labelJa: '公的出費（75年累計）', labelEn: 'Public spending (75-year total)', axisJa: '公的出費（億円）', axisEn: 'Public spending (¥100M)', scale: value => Number(value || 0) / 100_000_000, digits: 1 },
]

function chartMetric(key, lang) {
  const metric = CHART_METRICS.find(item => item.key === key) ?? CHART_METRICS[0]
  return { ...metric, label: metric[lang === 'ja' ? 'labelJa' : 'labelEn'], axisLabel: metric[lang === 'ja' ? 'axisJa' : 'axisEn'] }
}

function tickFormatter(metric) {
  return value => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: metric.digits })
}

function numericDomain(values) {
  const finite = values.filter(Number.isFinite)
  if (!finite.length) return [0, 1]
  const min = Math.min(...finite)
  const max = Math.max(...finite)
  const span = max - min
  const padding = span > 0 ? span * 0.07 : Math.max(Math.abs(max) * 0.07, 1)
  return [Math.max(0, min - padding), max + padding]
}

function mean(rows, key) {
  if (!rows.length) return 0
  return rows.reduce((sum, row) => sum + (Number(row[key]) || 0), 0) / rows.length
}

function playerOutcome(history = []) {
  return {
    flood_damage_jpy: history.reduce((sum, row) => sum + (Number(row['Flood Damage JPY']) || 0), 0),
    crop_yield: mean(history, 'Crop Yield'),
    ecosystem_level: mean(history, 'Ecosystem Level'),
    public_cost_jpy: history.reduce((sum, row) => sum + (Number(row['Municipal Cost']) || 0), 0),
  }
}

function formatOku(value, digits = 1, lang = 'ja') {
  const amount = (Number(value || 0) / 100_000_000).toLocaleString(undefined, { maximumFractionDigits: digits })
  return lang === 'ja' ? `${amount}億円` : `¥${Math.round(Number(value || 0)).toLocaleString('en-US')}`
}

function formatMetric(key, value, lang = 'ja') {
  if (key === 'flood_damage_jpy' || key === 'public_cost_jpy') return formatOku(value, 1, lang)
  if (key === 'crop_yield') return `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} kg/ha`
  return `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`
}

function policyText(policy, labels = {}, lang = 'ja') {
  const selected = Object.entries(policy.allocations ?? {})
    .filter(([, points]) => Number(points) > 0)
    .map(([key, points]) => `${labels[key] ?? key} ${points} ${lang === 'ja' ? '点' : 'pt'}`)
  return selected.join(' / ') || (lang === 'ja' ? '投資なし' : 'No investment')
}

function OutcomeRange({ title, metricKey, range, player, lang }) {
  return (
    <article className={s.rangeCard}>
      <span>{title}</span>
      <strong>{formatMetric(metricKey, range?.min, lang)}–{formatMetric(metricKey, range?.max, lang)}</strong>
      <small>{lang === 'ja' ? 'あなたの結果：' : 'Your result: '}{formatMetric(metricKey, player, lang)}</small>
    </article>
  )
}

function scenarioPolicyHistory(scenario) {
  return (scenario?.policies ?? []).map((policy, index) => ({
    year: 2026 + index * 25,
    sliders: policy.allocations ?? {},
  }))
}

function ScenarioPath({ scenario, labels, lang, showPathwayMap = false }) {
  if (!scenario) return null
  return (
    <div className={s.pathDetail}>
      <div className={s.pathMetrics}>
        <span>{lang === 'ja' ? '洪水被害' : 'Flood damage'}<strong>{formatOku(scenario.flood_damage_jpy, 1, lang)}</strong></span>
        <span>{lang === 'ja' ? '農作物生産高' : 'Crop production'}<strong>{formatMetric('crop_yield', scenario.crop_yield, lang)}</strong></span>
        <span>{lang === 'ja' ? '生態系' : 'Ecosystem'}<strong>{formatMetric('ecosystem_level', scenario.ecosystem_level, lang)}</strong></span>
        <span>{lang === 'ja' ? '公的出費' : 'Public spending'}<strong>{formatOku(scenario.public_cost_jpy, 1, lang)}</strong></span>
      </div>
      {showPathwayMap ? (
        <div className={s.representativeMap}>
          <DecisionPathwayMap policyHistory={scenarioPolicyHistory(scenario)} showHeading={false} />
        </div>
      ) : <div className={s.turnList}>
        {(scenario.policies ?? []).map(policy => (
          <div className={s.turnRow} key={policy.turn}>
            <strong>{lang === 'ja' ? `第${policy.turn}ターン` : `Turn ${policy.turn}`}</strong>
            <div>
              <span>{lang === 'ja' ? policy.package_name : (PACKAGE_NAMES_EN[policy.package_name] ?? policy.package_name)} · {lang === 'ja' ? `予算${policy.budget}点` : `Budget ${policy.budget} pt`}</span>
              <p>{policyText(policy, labels, lang)}</p>
            </div>
          </div>
        ))}
      </div>}
    </div>
  )
}

function ScatterTooltip({ active, payload, lang }) {
  if (!active || !payload?.length) return null
  const point = payload[0]?.payload ?? {}
  return (
    <div className={s.chartTooltip}>
      <strong>{point.player ? (lang === 'ja' ? 'あなたの結果' : 'Your result') : `${lang === 'ja' ? 'シナリオ' : 'Scenario'} #${point.id}`}</strong>
      <span>{lang === 'ja' ? '洪水被害：' : 'Flood damage: '}{formatOku(point.flood_damage_jpy, 1, lang)}</span>
      <span>{lang === 'ja' ? '農作物：' : 'Crops: '}{formatMetric('crop_yield', point.crop_yield, lang)}</span>
      <span>{lang === 'ja' ? '生態系：' : 'Ecosystem: '}{formatMetric('ecosystem_level', point.ecosystem_level, lang)}</span>
      <span>{lang === 'ja' ? '公的出費：' : 'Public spending: '}{formatOku(point.public_cost_jpy, 1, lang)}</span>
      {point.pareto && <b>{lang === 'ja' ? 'パレート解' : 'Pareto solution'}</b>}
    </div>
  )
}

function ThreeDOutcomeChart({ points, player, ranges, lang }) {
  const [rotation, setRotation] = useState({ yaw: -0.55, pitch: 0.32 })
  const dragRef = useRef(null)
  const normalize = (key, value) => {
    const range = ranges?.[key]
    const min = Number(range?.min) || 0
    const max = Number(range?.max) || min + 1
    return Math.max(0, Math.min(1, (Number(value) - min) / Math.max(max - min, 1e-9)))
  }
  const projectCoordinates = ([x, y, z]) => {
    const cosYaw = Math.cos(rotation.yaw)
    const sinYaw = Math.sin(rotation.yaw)
    const cosPitch = Math.cos(rotation.pitch)
    const sinPitch = Math.sin(rotation.pitch)
    const yawX = x * cosYaw + z * sinYaw
    const yawZ = -x * sinYaw + z * cosYaw
    const pitchY = y * cosPitch - yawZ * sinPitch
    const depth = y * sinPitch + yawZ * cosPitch
    const perspective = 1 / (1 + depth * 0.38)
    return {
      x: 450 + yawX * 570 * perspective,
      y: 215 - pitchY * 350 * perspective,
      depth,
    }
  }
  const projectPoint = point => projectCoordinates([
    normalize('flood_damage_jpy', point.flood_damage_jpy) - 0.5,
    normalize('crop_yield', point.crop_yield) - 0.5,
    normalize('ecosystem_level', point.ecosystem_level) - 0.5,
  ])
  const cubeCoordinates = {
    o: [-0.5, -0.5, -0.5], x: [0.5, -0.5, -0.5], y: [-0.5, 0.5, -0.5], z: [-0.5, -0.5, 0.5],
    xy: [0.5, 0.5, -0.5], xz: [0.5, -0.5, 0.5], yz: [-0.5, 0.5, 0.5], xyz: [0.5, 0.5, 0.5],
  }
  const cube = Object.fromEntries(Object.entries(cubeCoordinates).map(([key, value]) => [key, projectCoordinates(value)]))
  const edges = [
    ['o', 'x'], ['o', 'y'], ['o', 'z'], ['x', 'xy'], ['x', 'xz'],
    ['y', 'xy'], ['y', 'yz'], ['z', 'xz'], ['z', 'yz'],
    ['xy', 'xyz'], ['xz', 'xyz'], ['yz', 'xyz'],
  ]
  const ordered = points
    .map(point => ({ point, position: projectPoint(point) }))
    .sort((a, b) => b.position.depth - a.position.depth)
  const playerPosition = projectPoint(player)
  const axisLabels = [
    { text: lang === 'ja' ? '洪水被害' : 'Flood damage', position: projectCoordinates([0.72, -0.5, -0.5]) },
    { text: lang === 'ja' ? '農作物' : 'Crops', position: projectCoordinates([-0.5, 0.72, -0.5]) },
    { text: lang === 'ja' ? '生態系' : 'Ecosystem', position: projectCoordinates([-0.5, -0.5, 0.72]) },
  ]

  const startDrag = event => {
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, ...rotation }
  }
  const moveDrag = event => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    setRotation({
      yaw: drag.yaw + (event.clientX - drag.x) * 0.009,
      pitch: Math.max(-1.2, Math.min(1.2, drag.pitch - (event.clientY - drag.y) * 0.009)),
    })
  }
  const endDrag = event => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    dragRef.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)
  }

  return (
    <div>
      <div className={s.threeDControls}>
        <span>{lang === 'ja' ? '図をドラッグして回転できます' : 'Drag the chart to rotate it'}</span>
        <button type="button" onClick={() => setRotation({ yaw: -0.55, pitch: 0.32 })}>{lang === 'ja' ? '向きを戻す' : 'Reset view'}</button>
      </div>
      <div className={s.threeDWrap}>
      <svg
        viewBox="0 0 900 430"
        role="img"
        aria-label={lang === 'ja' ? 'ドラッグして回転できる、洪水被害、農作物生産高、生態系の3次元散布図' : 'Rotatable 3D scatter plot of flood damage, crop production, and ecosystem outcomes'}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <g className={s.cubeLines}>
          {edges.map(([from, to]) => (
            <line key={`${from}-${to}`} x1={cube[from].x} y1={cube[from].y} x2={cube[to].x} y2={cube[to].y} />
          ))}
        </g>
        <g className={s.cubeLabels}>
          {axisLabels.map(label => <text key={label.text} x={label.position.x} y={label.position.y}>{label.text}</text>)}
        </g>
        <g>
          {ordered.map(({ point, position }) => (
              <circle
                key={point.id}
                cx={position.x}
                cy={position.y}
                r={point.pareto ? 4 : 2.4}
                className={point.pareto ? s.threeDParetoPoint : s.threeDPoint}
              >
                <title>{`#${point.id} | ${formatOku(point.flood_damage_jpy, 1, lang)} | ${formatMetric('crop_yield', point.crop_yield, lang)} | ${formatMetric('ecosystem_level', point.ecosystem_level, lang)}`}</title>
              </circle>
          ))}
          <polygon
            points={`${playerPosition.x},${playerPosition.y - 8} ${playerPosition.x + 7},${playerPosition.y} ${playerPosition.x},${playerPosition.y + 8} ${playerPosition.x - 7},${playerPosition.y}`}
            className={s.threeDPlayerPoint}
          >
            <title>{lang === 'ja' ? 'あなたの結果' : 'Your result'}</title>
          </polygon>
        </g>
      </svg>
      </div>
    </div>
  )
}

export default function ScenarioExplorationPage({ sim, onSelectResultPage, onOpenSurvey }) {
  const { lang } = useTranslation()
  const { history = [], mode = 'team', rcpValue = 4.5, modelOverrides } = sim.gameState
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [xMetricKey, setXMetricKey] = useState('flood_damage_jpy')
  const [yMetricKey, setYMetricKey] = useState('crop_yield')
  const player = useMemo(() => playerOutcome(history), [history])
  const policyLabels = useMemo(() => lang === 'ja'
    ? (data?.policy_labels ?? {})
    : Object.fromEntries(Object.entries(POLICY_MANA_RULES).map(([key, rule]) => [key, rule.labelEn])), [data?.policy_labels, lang])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    fetch(`${API}/scenario-exploration`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode,
        rcp_value: rcpValue === 'composite' ? 4.5 : Number(rcpValue),
        model_overrides: modelOverrides,
      }),
      signal: controller.signal,
    })
      .then(async response => {
        if (!response.ok) throw new Error(await response.text())
        return response.json()
      })
      .then(result => {
        setData(result)
        setSelectedId(String(result.pareto_scenarios?.[0]?.id ?? ''))
      })
      .catch(err => {
        if (err.name !== 'AbortError') setError(err.message || String(err))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [mode, rcpValue, modelOverrides])

  const selectedScenario = data?.pareto_scenarios?.find(item => String(item.id) === selectedId)
  const xMetric = chartMetric(xMetricKey, lang)
  const yMetric = chartMetric(yMetricKey, lang)
  const allChartRows = [...(data?.points ?? []), player]
  const scatterPoints = (data?.points ?? []).map(point => ({
    ...point,
    x: xMetric.scale(point[xMetricKey]),
    y: yMetric.scale(point[yMetricKey]),
  }))
  const playerPoint = [{ ...player, x: xMetric.scale(player[xMetricKey]), y: yMetric.scale(player[yMetricKey]), player: true }]
  const xDomain = numericDomain(allChartRows.map(row => xMetric.scale(row[xMetricKey])))
  const yDomain = numericDomain(allChartRows.map(row => yMetric.scale(row[yMetricKey])))

  const changeXMetric = nextKey => {
    if (nextKey === yMetricKey) setYMetricKey(xMetricKey)
    setXMetricKey(nextKey)
  }

  const changeYMetric = nextKey => {
    if (nextKey === xMetricKey) setXMetricKey(yMetricKey)
    setYMetricKey(nextKey)
  }

  return (
    <main className={s.page}>
      <ResultTabs active="scenario_exploration" onSelect={onSelectResultPage} onOpenSurvey={onOpenSurvey} />
      <div className={s.content}>
        <div className={s.headerRow}>
          <div>
            <span className={s.kicker}>SCENARIO EXPLORATION</span>
            <h1>{lang === 'ja' ? 'あり得た適応シナリオ' : 'Possible Adaptation Scenarios'}</h1>
            <p>{lang === 'ja' ? '3ターンの政策経路を総当たりし、2100年までに到達し得た結果の幅を示します。' : 'Explore combinations of three-turn policy pathways and the range of outcomes they could produce by 2100.'}</p>
          </div>
        </div>

        {loading && <section className={s.stateCard}><div className={s.spinner} /><strong>{lang === 'ja' ? 'シナリオを探索しています…' : 'Exploring scenarios…'}</strong><span>{lang === 'ja' ? '初回は数秒かかります。' : 'The first load may take a few seconds.'}</span></section>}
        {!loading && error && <section className={s.stateCard}><strong>{lang === 'ja' ? '探索結果を読み込めませんでした' : 'Could not load exploration results'}</strong><span>{error}</span></section>}

        {!loading && data && (
          <>
            <section className={s.methodCard}>
              <strong>{lang === 'ja' ? `${data.package_count}種類の代表政策 × 3ターン：${data.scenario_count.toLocaleString()}経路を全探索` : `${data.package_count} representative policies × 3 turns: ${data.scenario_count.toLocaleString()} pathways explored`}</strong>
              <p>{lang === 'ja' ? '各ターンの予算減少や政策上限も反映しています。点単位の全配分はチームモードで理論上約32億経路になるため、この画面では意味の異なる代表政策パッケージの全順列を比較しています。' : 'The search accounts for declining budgets and policy limits in each turn. Because point-by-point allocations would create roughly 3.2 billion pathways in team mode, this view compares every sequence of distinct representative policy packages.'}</p>
              <span>{climateScenarioLabel(data.rcp_value)} · {lang === 'ja' ? `パレート解 ${data.pareto_count}件` : `${data.pareto_count} Pareto solutions`}</span>
            </section>

            <section className={s.rangeGrid}>
              {CHART_METRICS.map(metric => <OutcomeRange key={metric.key} title={metric[lang === 'ja' ? 'labelJa' : 'labelEn']} metricKey={metric.key} range={data.ranges[metric.key]} player={player[metric.key]} lang={lang} />)}
            </section>

            <section className={s.chartCard}>
              <div className={s.sectionHeading}>
                <div><span>{lang === 'ja' ? '全探索の分布' : 'ALL PATHWAYS'}</span><h2>{lang === 'ja' ? `${xMetric.label}と${yMetric.label}のトレードオフ` : `${xMetric.label} vs. ${yMetric.label}`}</h2></div>
                <div className={s.legend}><span><i className={s.normalDot} />{lang === 'ja' ? '探索経路' : 'Pathways'}</span><span><i className={s.paretoDot} />{lang === 'ja' ? 'パレート解' : 'Pareto solutions'}</span><span><i className={s.playerDot} />{lang === 'ja' ? 'あなた' : 'You'}</span></div>
              </div>
              <div className={s.axisControls}>
                <label>{lang === 'ja' ? '横軸' : 'X axis'}<select value={xMetricKey} onChange={event => changeXMetric(event.target.value)}>{CHART_METRICS.map(metric => <option key={metric.key} value={metric.key}>{metric[lang === 'ja' ? 'labelJa' : 'labelEn']}</option>)}</select></label>
                <button type="button" onClick={() => { setXMetricKey(yMetricKey); setYMetricKey(xMetricKey) }} aria-label={lang === 'ja' ? '横軸と縦軸を入れ替える' : 'Swap the X and Y axes'}>⇄</button>
                <label>{lang === 'ja' ? '縦軸' : 'Y axis'}<select value={yMetricKey} onChange={event => changeYMetric(event.target.value)}>{CHART_METRICS.map(metric => <option key={metric.key} value={metric.key}>{metric[lang === 'ja' ? 'labelJa' : 'labelEn']}</option>)}</select></label>
              </div>
              <div className={s.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 12, right: 24, bottom: 48, left: 42 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(60,80,95,.14)" />
                    <XAxis type="number" dataKey="x" name={xMetric.label} domain={xDomain} tickFormatter={tickFormatter(xMetric)} tick={{ fontSize: 11 }} label={{ value: xMetric.axisLabel, position: 'insideBottom', offset: -30 }} />
                    <YAxis type="number" dataKey="y" name={yMetric.label} domain={yDomain} tickFormatter={tickFormatter(yMetric)} width={82} tick={{ fontSize: 11 }} label={{ value: yMetric.axisLabel, angle: -90, position: 'insideLeft', offset: -28 }} />
                    <Tooltip content={<ScatterTooltip lang={lang} />} />
                    <Scatter data={scatterPoints}>
                      {scatterPoints.map(point => <Cell key={point.id} fill={point.pareto ? '#4a8c5c' : 'rgba(61,107,143,.35)'} />)}
                    </Scatter>
                    <Scatter data={playerPoint} fill="#bf4545" shape="star" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              <p className={s.chartNote}>{lang === 'ja' ? '軸の単位はタイトルにまとめ、探索結果とあなたの結果を含む範囲から目盛りを計算しています。' : 'Axis units appear in the titles; scales include both the explored pathways and your result.'}</p>
            </section>

            <section className={s.chartCard}>
              <div className={s.sectionHeading}>
                <div><span>3D OUTCOMES</span><h2>{lang === 'ja' ? '洪水被害 × 農作物生産高 × 生態系' : 'Flood Damage × Crop Production × Ecosystem'}</h2></div>
                <div className={s.legend}><span><i className={s.normalDot} />{lang === 'ja' ? '探索経路' : 'Pathways'}</span><span><i className={s.paretoDot} />{lang === 'ja' ? 'パレート解' : 'Pareto solutions'}</span><span><i className={s.playerDot} />{lang === 'ja' ? 'あなた' : 'You'}</span></div>
              </div>
              <ThreeDOutcomeChart points={data.points} player={player} ranges={data.ranges} lang={lang} />
              <p className={s.chartNote}>{lang === 'ja' ? '公的出費を除く3指標を、正規化した3D空間から投影しています。右ほど洪水被害が大きく、上ほど農作物生産高、右上方向の奥行きほど生態系が高い結果です。' : 'This projects the three non-cost indicators into a normalized 3D space. Flood damage increases to the right, crop production upward, and ecosystem performance with depth.'}</p>
            </section>

            <section className={s.representativeSection}>
              <div className={s.sectionHeading}><div><span>{lang === 'ja' ? '代表解' : 'REPRESENTATIVE SOLUTIONS'}</span><h2>{lang === 'ja' ? '目的によって異なる政策経路' : 'Different pathways for different goals'}</h2></div></div>
              <div className={s.representativeGrid}>
                {data.representatives.map(scenario => (
                  <article className={s.representativeCard} key={scenario.kind}>
                    <h3>{lang === 'ja' ? scenario.label : (REPRESENTATIVE_LABELS_EN[scenario.kind] ?? scenario.label)}</h3>
                    <ScenarioPath scenario={scenario} labels={policyLabels} lang={lang} showPathwayMap />
                  </article>
                ))}
              </div>
            </section>

            <section className={s.paretoSection}>
              <div className={s.sectionHeading}>
                <div><span>PARETO FRONT</span><h2>{lang === 'ja' ? 'パレート解を詳しく見る' : 'Inspect Pareto solutions'}</h2></div>
                <select value={selectedId} onChange={event => setSelectedId(event.target.value)}>
                  {data.pareto_scenarios.map(scenario => (
                    <option key={scenario.id} value={scenario.id}>{lang === 'ja' ? '解' : 'Solution'} #{scenario.id} · {lang === 'ja' ? 'バランス' : 'balance'} {scenario.balanced_score.toFixed(1)}</option>
                  ))}
                </select>
              </div>
              <ScenarioPath scenario={selectedScenario} labels={policyLabels} lang={lang} />
            </section>
          </>
        )}
      </div>
    </main>
  )
}
