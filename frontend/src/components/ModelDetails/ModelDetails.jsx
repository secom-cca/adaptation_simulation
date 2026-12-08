import React, { useEffect, useState } from 'react'
import { useTranslation } from '../../contexts/LanguageContext.jsx'
import { CLIMATE_SCENARIOS, climateScenarioLabel } from '../../data/climateScenarios.js'
import { POLICY_MANA_RULES, POLICY_POINT_KEYS } from '../../data/budget.js'
import { MODEL_REFERENCES, MODEL_SECTIONS } from './modelNotes.js'
import s from './ModelDetails.module.css'

const API = import.meta.env.VITE_API_BASE || '/api'
const CLIMATE_PARAMETERS = {
  temp_trend: ['年平均気温の上昇率', 'Annual temperature trend', '°C/year', 'αₜ'],
  extreme_precip_freq_trend: ['極端降雨の相対頻度上昇率', 'Relative trend in extreme rainfall frequency', '1/year', 'αꜰ'],
  extreme_precip_intensity_trend: ['豪雨分布の尺度増加率', 'Trend in the extreme rainfall scale', 'mm/year', 'αᵢ'],
}
// [ja, en, unit, symbol, spinner step]. Typed values need not be multiples of the step.
const PARAMETERS = {
  runoff_coef: ['即時流出率', 'Runoff fraction', '–', 'cᵣ', '0.05'],
  necessary_water_for_crops: ['農業取水量', 'Agricultural water withdrawal', 'mm/year', 'A_w', '1'],
  agricultural_return_flow_ratio: ['農業取水の戻り水率', 'Agricultural return flow fraction', '–', 'r_w', '0.05'],
  forest_degradation_rate: ['森林の基準年間減衰率', 'Base annual forest loss rate', '1/year', 'd₀', '0.001'],
  forest_flood_reduction_coef: ['森林による越流補正係数', 'Forest effect on overflow', '–', 'kꜰ', '0.1'],
  forest_water_retention_coef: ['森林浸透係数', 'Forest infiltration coefficient', '–', 'kᵢ', '0.1'],
  max_potential_yield: ['潜在収量', 'Potential crop yield', 'kg/ha', 'Yₘₐₓ', '100'],
  paddy_dam_yield_coef: ['田んぼダムの最大収量損失率', 'Maximum paddy-dam yield penalty', '–', 'k_p', '0.01'],
  flood_crop_damage_coef: ['洪水被害額から収量損失への換算係数', 'Crop loss per yen of flood damage', 'kg/ha per JPY', 'k_y', '0.000001'],
  flood_damage_coefficient: ['越流量あたりの洪水被害額', 'Flood losses per mm of overflow', 'JPY/mm', 'kᴅ', '100000'],
  levee_ecosystem_damage_coef: ['堤防の生態系減点係数', 'Levee penalty on the ecosystem index', 'pt/mm', 'kₑ', '0.01'],
}
const PARAMETER_GROUPS = [
  ['水循環・農業用水', 'Water balance and agricultural water', ['runoff_coef', 'necessary_water_for_crops', 'agricultural_return_flow_ratio']],
  ['森林・森林保全', 'Forests and conservation', ['forest_degradation_rate', 'forest_flood_reduction_coef', 'forest_water_retention_coef']],
  ['農業・田んぼダム', 'Agriculture and paddy-field dams', ['max_potential_yield', 'paddy_dam_yield_coef', 'flood_crop_damage_coef']],
  ['洪水・堤防', 'Flood damage and levees', ['flood_damage_coefficient', 'levee_ecosystem_damage_coef']],
]
const EMPTY = {}

const SUBSCRIPT = {
  'ₜ': 't', '₀': '0', '₁': '1', '₋': '−', 'ₚ': 'p', 'ꜰ': 'F', 'ᵢ': 'i', 'ₘ': 'm',
  'ᵣ': 'r', 'ₒ': 'o', 'ᵦ': 'b', 'ₐ': 'a', 'ₓ': 'x', 'ₗ': 'l', 'ᴅ': 'D', '꜀': 'c',
  'ₑ': 'e', 'ⱼ': 'j', 'ᵤ': 'u', 'ᵥ': 'v',
}
const subscriptRun = `[${Object.keys(SUBSCRIPT).join('')}]+`
const embeddedSymbol = new RegExp(String.raw`([A-Za-zΑ-ωΔ][A-Za-zΑ-ωΔ̄]*${subscriptRun}|[A-Za-zΑ-ωΔ][A-Za-zΑ-ωΔ̄]*_(?:\{[^}]+\}|[A-Za-z]+))`, 'gu')

function normalizeNotation(expression) {
  return expression.replace(new RegExp(subscriptRun, 'gu'), run => {
    const sub = [...run].map(character => SUBSCRIPT[character]).join('')
    return `_{${sub}}`
  })
}

function mathAtom(token) {
  if (token.endsWith('²')) return <msup>{mathAtom(token.slice(0, -1))}<mn>2</mn></msup>
  const subscript = token.match(/^([^_]+)_(?:\{([^}]+)\}|(.+))$/u)
  if (subscript) {
    const index = subscript[2] ?? subscript[3]
    const parts = index.split('−')
    const renderedIndex = parts.length === 1
      ? (/^\d+$/.test(index) ? <mn>{index}</mn> : <mi mathvariant="normal" className={/^[tijnτ]$/.test(index) ? s.variable : undefined}>{index}</mi>)
      : <mrow>{parts.map((part, position) => <React.Fragment key={position}>{position > 0 && <mo>−</mo>}{/^\d+$/.test(part) ? <mn>{part}</mn> : <mi mathvariant="normal" className={s.variable}>{part}</mi>}</React.Fragment>)}</mrow>
    return <msub>{mathAtom(subscript[1])}{renderedIndex}</msub>
  }
  if (/^\d/.test(token)) return <mn>{token}</mn>
  if (token === 'Σ') return <mo>∑</mo>
  const upright = ['max', 'min', 'clip', 'exp', 'Normal', 'Poisson', 'Gumbel', 'ET'].includes(token)
  return <mi mathvariant="normal" className={upright ? undefined : s.variable}>{token}</mi>
}

function InlineSymbol({ value }) {
  return <math className={s.inlineSymbol}>
    <mrow>{value.split(', ').map((symbol, index) => (
      <mrow key={symbol}>{index > 0 && <mo>,</mo>}{mathAtom(normalizeNotation(symbol))}</mrow>
    ))}</mrow>
  </math>
}

function MathText({ text }) {
  return text.split(embeddedSymbol).map((part, index) => (
    index % 2 ? <InlineSymbol key={index} value={part} /> : part
  ))
}

function Formula({ expression }) {
  const atom = String.raw`[\p{L}\p{N}.̄]+(?:_(?:\{[^}]+\}|[\p{L}\p{N}]+))?`
  const tokens = normalizeNotation(expression).match(new RegExp(`${atom}/${atom}|${atom}|[^\\s]|\\s+`, 'gu')) ?? []
  return <div className={s.formula}>
    <math display="block">
      <mrow>{tokens.map((token, index) => {
        if (token.length > 1 && token.includes('/')) {
          const [top, bottom] = token.split('/')
          return <mfrac key={index}>{mathAtom(top)}{mathAtom(bottom)}</mfrac>
        }
        if (/^\s+$/.test(token)) return <mspace key={index} width="0.24em" />
        if (/^[+−=×·∼(),/]$/.test(token)) return <mo key={index}>{token}</mo>
        return <React.Fragment key={index}>{mathAtom(token)}</React.Fragment>
      })}</mrow>
    </math>
  </div>
}

export default function ModelDetails({ rcpValue, modelOverrides = EMPTY, onSave, onClose }) {
  const { lang } = useTranslation()
  const ja = lang === 'ja'
  const local = (jp, en) => ja ? jp : en
  const [metadata, setMetadata] = useState(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(modelOverrides)
  const [invalidKey, setInvalidKey] = useState(null)
  const selected = rcpValue === 'composite' ? 4.5 : Number(rcpValue)
  const defaults = metadata?.defaults
  const keys = Object.keys(PARAMETERS).filter(key => metadata?.ranges?.[key] && defaults?.[key] != null)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${API}/model-parameters`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Model parameters unavailable')
        return response.json()
      })
      .then(setMetadata)
      .catch(error => { if (error.name !== 'AbortError') setLoadFailed(true) })
    return () => controller.abort()
  }, [retry])

  useEffect(() => {
    const handleEscape = event => {
      if (event.key === 'Escape' && !event.defaultPrevented) onClose()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onClose])

  function saveParameters(event) {
    event.preventDefault()
    if (!onSave || !keys.length) return
    const next = {}
    for (const key of keys) {
      const raw = draft[key] ?? defaults[key]
      const value = Number(raw)
      const { min, max } = metadata.ranges[key]
      if (raw === '' || !Number.isFinite(value) || value < min || value > max) {
        setInvalidKey(key)
        event.currentTarget.querySelector(`[aria-describedby="range-${key}"]`)?.focus()
        return
      }
      if (value !== defaults[key]) next[key] = value
    }
    setInvalidKey(null)
    onSave(next)
    setEditing(false)
  }

  const parameterTitle = local('モデルパラメータ', 'Model parameters')
  const configuredValue = key => modelOverrides[key] ?? defaults?.[key]

  return (
    <div className={s.overlay} role="dialog" aria-modal="true" aria-labelledby="model-details-title">
      <article className={s.page}>
        <header className={s.header}>
          <div>
            <h1 id="model-details-title">{local('モデル詳細', 'Model details')}</h1>
            <p>{climateScenarioLabel(rcpValue)} · {local('2026–2100年 ｜ 1年刻み・全3ターン', '2026–2100 · Annual steps, three turns')}</p>
          </div>
          <button type="button" onClick={onClose} autoFocus>{local('閉じる', 'Close')}</button>
        </header>
        <div className={s.layout}>
          <nav className={s.contents} aria-label={local('モデル詳細の目次', 'Model details contents')}>
            <a href="#model-parameters">{parameterTitle}</a>
            {MODEL_SECTIONS.map(section => <a key={section.id} href={`#model-${section.id}`}>{section.title[ja ? 0 : 1]}</a>)}
            <a href="#model-references">{local('参考文献', 'References')}</a>
          </nav>
          <main className={s.body}>
            <section id="model-parameters" className={s.section}>
              <h2>{parameterTitle}</h2>
              <p>{onSave
                ? local('最初の25年を計算する前まで、ここで設定を変更できます。', 'You can change these settings until you run the first 25 years.')
                : local('このプレイの設定は、最初の25年の計算開始時に固定されました。', 'These settings were locked when the first 25-year calculation started.')}</p>
              <p>{local('気候係数はシナリオごとの固定値です。ここで変更できる値は、無対策ケースを含むすべての比較ケースに適用します。', 'Climate coefficients are fixed for each scenario. Editable values apply to all comparison cases, including the no-policy baseline.')}</p>
              {loadFailed && <p role="alert">{local('パラメータを取得できませんでした。', 'Could not load model parameters.')} <button type="button" onClick={() => { setLoadFailed(false); setRetry(value => value + 1) }}>{local('再試行', 'Retry')}</button></p>}
              {!metadata && !loadFailed && <p role="status">{local('設定を読み込み中…', 'Loading settings…')}</p>}
              {keys.length > 0 && (
                <form onSubmit={saveParameters} noValidate>
                  <div className={s.tableWrap}>
                    <table className={s.parameterTable}>
                      <thead><tr><th>{local('パラメータ', 'Parameter')}</th><th>{local('既定値', 'Default')}</th><th>{local('設定値', 'Session value')}</th></tr></thead>
                      {PARAMETER_GROUPS.map(([jpGroup, enGroup, groupKeys]) => <tbody key={enGroup}>
                        <tr className={s.parameterGroup}><th scope="rowgroup" colSpan="3">{local(jpGroup, enGroup)}</th></tr>
                        {groupKeys.filter(key => keys.includes(key)).map(key => {
                        const [jp, en, unit, symbol, step] = PARAMETERS[key]
                        const label = `${local(jp, en)} ${symbol}`
                        const { min, max } = metadata.ranges[key]
                        return <tr key={key}>
                          <th scope="row">
                            {local(jp, en)} <InlineSymbol value={symbol} />
                            <small>{key === 'agricultural_return_flow_ratio' ? local('割合（0.20 = 20%）', 'Fraction (0.20 = 20%)') : `(${unit})`}</small>
                          </th>
                          <td>{defaults[key]}</td>
                          <td>{editing ? <>
                            <input type="number" aria-label={label} aria-describedby={`range-${key}`} required min={min} max={max} step={step} aria-invalid={invalidKey === key}
                              value={draft[key] ?? defaults[key]}
                              onChange={event => setDraft(previous => ({ ...previous, [key]: event.target.value }))}
                            />
                            <small id={`range-${key}`}>{min}–{max}</small>
                            {invalidKey === key && <small role="alert" className={s.inputError}>{local('範囲内の数値を入力してください。', 'Enter a number within the range.')}</small>}
                          </> : configuredValue(key)}</td>
                        </tr>
                      })}</tbody>)}
                    </table>
                  </div>
                  {onSave && (editing ? <div className={s.actions}>
                    <button type="button" onClick={() => { setDraft({}); setInvalidKey(null) }}>{local('既定値に戻す', 'Reset to defaults')}</button>
                    <button type="submit">{local('設定を保存', 'Apply settings')}</button>
                  </div> : <button type="button" onClick={() => { setDraft(modelOverrides); setEditing(true) }}>{local('パラメータを変更する', 'Edit model parameters')}</button>)}
                </form>
              )}
            </section>
            {MODEL_SECTIONS.map(section => (
              <section id={`model-${section.id}`} key={section.id} className={s.section}>
                <h2>{section.title[ja ? 0 : 1]}</h2>
                <p><MathText text={section.text[ja ? 0 : 1]} /></p>
                {section.equations.map(([jp, en, equation]) => (
                  <div key={equation} className={s.equationBlock}>
                    <h3><MathText text={local(jp, en)} /></h3>
                    <Formula expression={equation} />
                  </div>
                ))}
                {section.constants && <details className={s.constants} open>
                  <summary>{local('この節の固定値', 'Fixed values in this section')}</summary>
                  <dl>{section.constants.map(([symbol, jp, en, value]) => (
                    <div key={symbol}><dt><InlineSymbol value={symbol} /> · {local(jp, en)}</dt><dd>{value}</dd></div>
                  ))}</dl>
                </details>}
                {section.id === 'climate' && metadata?.climate_presets && <div className={s.tableWrap}>
                  <table className={s.rcpTable}>
                    <thead><tr><th>{local('シナリオ', 'Scenario')}</th>{Object.entries(CLIMATE_PARAMETERS).map(([key, [jp, en, unit, symbol]]) => <th key={key}>{local(jp, en)} <InlineSymbol value={symbol} /> ({unit})</th>)}</tr></thead>
                    <tbody>{CLIMATE_SCENARIOS.map(value => <tr key={value} className={value === selected ? s.selectedRow : ''}>
                      <th scope="row">{climateScenarioLabel(value)}</th>
                      {Object.keys(CLIMATE_PARAMETERS).map(key => <td key={key}>{metadata.climate_presets[value]?.[key]}</td>)}
                    </tr>)}</tbody>
                  </table>
                </div>}
                {section.id === 'budget' && <div className={s.tableWrap}>
                  <table className={s.policyTable}>
                    <thead><tr><th>{local('政策', 'Policy')}</th><th>{local('最低点', 'Minimum')}</th><th>{local('配分ルール', 'Allocation rule')}</th></tr></thead>
                    <tbody>{POLICY_POINT_KEYS.map(key => {
                      const rule = POLICY_MANA_RULES[key]
                      return <tr key={key}><th scope="row">{ja ? rule.labelJa : rule.labelEn}</th><td>{rule.min} pt</td><td>{ja ? rule.summaryJa : rule.summaryEn}</td></tr>
                    })}</tbody>
                  </table>
                </div>}
                <aside className={s.warning}><strong>{local('読み方の注意', 'How to interpret this')}</strong><p><MathText text={section.caveat[ja ? 0 : 1]} /></p></aside>
                <small className={s.source}>{section.source}</small>
              </section>
            ))}
            <section id="model-references" className={s.section}>
              <h2>{local('モデルの適用範囲と参考文献', 'Scope and references')}</h2>
              <p>{local('このモデルは仮想流域の政策比較を学ぶためのものです。年別の乱数シードは857＋経過年を使用します。文献は背景や実務手法を示すもので、ゲームの係数の校正資料ではありません。', 'This model is for learning about policy trade-offs in a fictional basin. The annual seed is 857 plus elapsed years. These references provide context and methods for real-world studies. They were not used to calibrate the game coefficients.')}</p>
              <ul className={s.limitList}>{MODEL_REFERENCES.map(([title, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{title}</a></li>)}</ul>
            </section>
          </main>
        </div>
      </article>
    </div>
  )
}
