import { useState, useCallback, useRef } from 'react'
import { sliderToBackend } from '../data/policyEffects.js'
import {
  buildBudgetRows,
  getCumulativePolicyMana,
  MANA_JPY_PER_YEAR,
  TURN_YEARS,
  COST_PER_MIGRATION,
  INFRA_COST_PER_MIGRATED_HOUSE_PER_YEAR,
  MIGRATION_INFRA_PENALTY_START_MANA,
} from '../data/budget.js'
import { formatJpyInline } from '../utils/formatJpy'
import {
  confirmSessionStart,
  lockModelSettings,
  emit,
  exportSessionJson,
  isExportDone,
  getExportError,
  resetOperationLog,
  setLogContext,
  beginEntryLogging,
  recordSurveySubmission,
  recordIntentSurveySubmission,
  recordPolicyAllocation,
} from '../logging/operationLog.js'
import { buildSurveyPayload } from '../data/surveyQuestions.js'
import { buildIntentSurveyPayload } from '../data/intentSurveyQuestions.js'

const API = import.meta.env.VITE_API_BASE || '/api'

async function wakeGpu(attempt = 0) {
  try {
    const response = await fetch(`${API}/gpu/wake`, { method: 'POST' })
    if (!response.ok) throw new Error(`GPU wake failed: HTTP ${response.status}`)
    const result = await response.json()
    if (result.retry_after_seconds && attempt < 3) {
      window.setTimeout(
        () => { void wakeGpu(attempt + 1) },
        Number(result.retry_after_seconds) * 1000,
      )
    }
  } catch (error) {
    console.warn('GPU wake request failed; the game will use its fallback response.', error)
  }
}

const INITIAL_VALUES = {
  temp: 15.5,
  precip: 1700.0,
  municipal_demand: 100.0,
  available_water: 2000.0,
  crop_yield: 4500.0,
  hot_days: 30.0,
  extreme_precip_freq: 0.1,
  ecosystem_level: 1000.0,
  levee_level: 0.0,
  high_temp_tolerance_level: 0.0,
  forest_area: 5000.0,
  planting_history: {},
  urban_level: 0.0,
  resident_capacity: 0.0,
  transportation_level: 100.0,
  levee_investment_total: 0.0,
  RnD_investment_total: 0.0,
  risky_house_total: 10000.0,
  non_risky_house_total: 0.0,
  resident_burden: 0.0,
  biodiversity_level: 0.0,
  paddy_dam_area: 0.0,
  cumulative_migrated_houses: 0.0,
  cumulative_house_migration_mana: 0.0,
  cumulative_planting_mana: 0.0,
  cumulative_agricultural_RnD_mana: 0.0,
  cumulative_defense_mana: 0.0,
  initial_risky_house_total: 10000.0,
  initial_crop_yield: 4500.0,
  events_state: {},
  available_budget_mana: 10.0,
  population_budget_multiplier: 1.0,
  population_decline_penalty_mana: 0.0,
  migration_infra_penalty_mana: 0.0,
  flood_recovery_penalty_mana: 0.0,
  last_25y_avg_flood_damage_jpy: 0.0,
}

const ZERO_SLIDERS = {
  planting_trees_amount: 0,
  dam_levee_construction_cost: 0,
  paddy_dam_construction_cost: 0,
  house_migration_amount: 0,
  capacity_building_cost: 0,
  agricultural_RnD_cost: 0,
  transportation_invest: 0,
}

function buildDecisionVar({ year, sliders, rcpValue }) {
  const numericRcp = rcpValue === 'composite' ? 4.5 : Number(rcpValue)
  return {
    year,
    cp_climate_params: Number.isFinite(numericRcp) ? numericRcp : 4.5,
    planting_trees_amount:       sliderToBackend('planting_trees_amount',       sliders.planting_trees_amount ?? 0),
    house_migration_amount:      sliderToBackend('house_migration_amount',       sliders.house_migration_amount ?? 0),
    dam_levee_construction_cost: sliderToBackend('dam_levee_construction_cost',  sliders.dam_levee_construction_cost ?? 0),
    paddy_dam_construction_cost: sliderToBackend('paddy_dam_construction_cost',  sliders.paddy_dam_construction_cost ?? 0),
    capacity_building_cost:      sliderToBackend('capacity_building_cost',       sliders.capacity_building_cost ?? 0),
    transportation_invest:       sliderToBackend('transportation_invest',        sliders.transportation_invest ?? 0),
    agricultural_RnD_cost:       sliderToBackend('agricultural_RnD_cost',       sliders.agricultural_RnD_cost ?? 0),
  }
}

// Map data[0] keys (backend output) back to CurrentValues keys (backend input)
function extractState(prev, row) {
  return {
    ...prev,
    temp:                    row['Temperature (ﾂｰC)'] ?? row['Temperature (邃・'] ?? row.temp ?? prev.temp,
    precip:                  row['Precipitation (mm)']         ?? prev.precip,
    available_water:         row['available_water']            ?? prev.available_water,
    crop_yield:              row['Crop Yield']                 ?? prev.crop_yield,
    municipal_demand:        row['Municipal Demand']           ?? prev.municipal_demand,
    hot_days:                row['Hot Days']                   ?? prev.hot_days,
    extreme_precip_freq:     row['Extreme Precip Frequency']   ?? prev.extreme_precip_freq,
    ecosystem_level:         row['Ecosystem Level']            ?? prev.ecosystem_level,
    levee_level:             row['Levee Level']                ?? prev.levee_level,
    high_temp_tolerance_level: row['High Temp Tolerance Level'] ?? prev.high_temp_tolerance_level,
    forest_area:             row['Forest Area']                ?? prev.forest_area,
    planting_history:        row['planting_history']           ?? prev.planting_history,
    urban_level:             row['Urban Level']                ?? prev.urban_level,
    resident_capacity:       row['Resident capacity']          ?? prev.resident_capacity,
    transportation_level:    row['transportation_level']       ?? prev.transportation_level,
    levee_investment_total:  row['Levee investment total']     ?? prev.levee_investment_total,
    RnD_investment_total:    row['RnD investment total']       ?? prev.RnD_investment_total,
    risky_house_total:       row['risky_house_total']          ?? prev.risky_house_total,
    non_risky_house_total:   row['non_risky_house_total']      ?? prev.non_risky_house_total,
    resident_burden:         row['Resident Burden']            ?? prev.resident_burden,
    biodiversity_level:      row['Ecosystem Level']            ?? prev.biodiversity_level,
    paddy_dam_area:          row['paddy_dam_area']             ?? prev.paddy_dam_area,
    cumulative_migrated_houses: row['cumulative_migrated_houses'] ?? prev.cumulative_migrated_houses,
    cumulative_house_migration_mana: row['cumulative_house_migration_mana'] ?? prev.cumulative_house_migration_mana,
    cumulative_planting_mana: row['cumulative_planting_mana'] ?? prev.cumulative_planting_mana,
    cumulative_agricultural_RnD_mana: row['cumulative_agricultural_RnD_mana'] ?? prev.cumulative_agricultural_RnD_mana,
    cumulative_defense_mana: row['cumulative_defense_mana'] ?? prev.cumulative_defense_mana,
    initial_risky_house_total: row['initial_risky_house_total'] ?? prev.initial_risky_house_total,
    initial_crop_yield:      row['initial_crop_yield']          ?? prev.initial_crop_yield,
    events_state:            row['events_state']                ?? prev.events_state,
    available_budget_mana:   row['available_budget_mana']       ?? prev.available_budget_mana,
    population_budget_multiplier: row['population_budget_multiplier'] ?? prev.population_budget_multiplier,
    population_decline_penalty_mana: row['population_decline_penalty_mana'] ?? prev.population_decline_penalty_mana,
    migration_infra_penalty_mana: row['migration_infra_penalty_mana'] ?? prev.migration_infra_penalty_mana,
    flood_recovery_penalty_mana: row['flood_recovery_penalty_mana'] ?? prev.flood_recovery_penalty_mana,
    last_25y_avg_flood_damage_jpy: row['last_25y_avg_flood_damage_jpy'] ?? prev.last_25y_avg_flood_damage_jpy,
  }
}

// Run 25 sequential simulation years and accumulate results
async function advance25Years({ currentValues, sliders, year, scenarioName, userName, rcpValue, policyHistory, history, modelOverrides }) {
  let state = { ...currentValues }
  const yearlyResults = []
  const budgetRows = buildBudgetRows(policyHistory, history, { year, sliders })
  const budgetRow = budgetRows[budgetRows.length - 1]

  for (let y = year; y < year + 25; y++) {
    const decisionVar = buildDecisionVar({ year: y, sliders, rcpValue })

    const res = await fetch(`${API}/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_name: userName,
        scenario_name: scenarioName,
        mode: 'Sequential Decision-Making Mode',
        decision_vars: [decisionVar],
        model_overrides: modelOverrides,
        num_simulations: 1,
        current_year_index_seq: {
          ...state,
          last_25y_avg_flood_damage_jpy: budgetRow?.appliedFloodDamage ?? 0,
          available_budget_mana: budgetRow?.availableBudgetPoints ?? 10,
          population_budget_multiplier: budgetRow?.populationMultiplier ?? 1,
          population_decline_penalty_mana: budgetRow?.populationPenaltyMana ?? 0,
          migration_infra_penalty_mana: budgetRow?.migrationReduction ?? 0,
          flood_recovery_penalty_mana: budgetRow?.floodReduction ?? 0,
        },
      }),
    })

    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      throw new Error(`Year ${y}: ${res.status} ${detail.slice(0, 200)}`)
    }
    const json = await res.json()
    const row = json.data[0]

    // FastAPI's response_model strips current_values, so extract next state from data[0]
    state = extractState(state, row)
    yearlyResults.push({ year: y, ...row })
  }

  return { newState: state, yearlyResults }
}

function attachExplicitBaselineRows(scenarioRows = [], baselineRows = []) {
  const baselineByYear = new Map(baselineRows.map(row => [row.year ?? row.Year, row]))
  return scenarioRows.map(row => {
    const year = row.year ?? row.Year
    const baseline = baselineByYear.get(year) ?? {}
    const baselineFlood = Number(baseline['Flood Damage JPY'])
    const flood = Number(row['Flood Damage JPY'])
    const baselineCrop = Number(baseline['Crop Yield'])
    const crop = Number(row['Crop Yield'])
    const baselineEco = Number(baseline['Ecosystem Level'])
    const eco = Number(row['Ecosystem Level'])

    return {
      ...row,
      'Baseline Flood Damage JPY (explicit)': Number.isFinite(baselineFlood) ? baselineFlood : undefined,
      'Damage Difference JPY (baseline - scenario)': Number.isFinite(baselineFlood) && Number.isFinite(flood) ? baselineFlood - flood : undefined,
      'Baseline Crop Yield (explicit)': Number.isFinite(baselineCrop) ? baselineCrop : undefined,
      'Crop Yield Difference (scenario - baseline)': Number.isFinite(baselineCrop) && Number.isFinite(crop) ? crop - baselineCrop : undefined,
      'Baseline Ecosystem Level (explicit)': Number.isFinite(baselineEco) ? baselineEco : undefined,
      'Ecosystem Difference (scenario - baseline)': Number.isFinite(baselineEco) && Number.isFinite(eco) ? eco - baselineEco : undefined,
    }
  })
}

/** Build the post-advance package used once both intent survey + simulation are ready. */
function buildAdvancePackage({
  s,
  sliders,
  scenarioRun,
  baselineRun,
  currentClimateRun = null,
  lowRcpRun = null,
  highRcpRun = null,
}) {
  const newState = scenarioRun.newState
  const yearlyResults = attachExplicitBaselineRows(scenarioRun.yearlyResults, baselineRun.yearlyResults)
  const newBaselineState = baselineRun.newState

  const nextYear = s.year + 25
  const nextCycle = s.cycle + 1
  const newHistory = [...s.history, ...yearlyResults]
  const newBaselineHistory = [...(s.baselineHistory ?? []), ...baselineRun.yearlyResults]
  const newCurrentClimateHistory = [
    ...(s.currentClimateHistory ?? []),
    ...(currentClimateRun?.yearlyResults ?? []),
  ]
  const newSensitivityHistories = {
    1.9: lowRcpRun
      ? [...(s.sensitivityHistories?.[1.9] ?? []), ...lowRcpRun.yearlyResults]
      : [...(s.sensitivityHistories?.[1.9] ?? [])],
    8.5: highRcpRun
      ? [...(s.sensitivityHistories?.[8.5] ?? []), ...highRcpRun.yearlyResults]
      : [...(s.sensitivityHistories?.[8.5] ?? [])],
  }
  const newPolicyHistory = [...(s.policyHistory ?? []), { year: s.year, sliders: { ...sliders } }]

  const modelEvents = dedupeEvents([
    ...collectTurnEvents(yearlyResults),
  ])
  const consequenceKey = modelEvents.length > 0 ? null : detectConsequenceEvent(yearlyResults)
  const order = s.exogenousOrder ?? []
  const exogenousKey = order.length > 0 ? order[(s.cycle - 1) % order.length] : null
  const finalState = exogenousKey ? applyExogenousEffect(newState, exogenousKey) : newState

  const emitted = new Set(s.emittedEventKeys ?? [])

  const rawPendingEvents = [...modelEvents]
  if (consequenceKey?.key && !emitted.has(consequenceKey.key)) {
    rawPendingEvents.push({ ...consequenceKey, type: 'consequence' })
  }
  if (exogenousKey) {
    rawPendingEvents.push({ key: exogenousKey, type: 'exogenous' })
  }

  const filteredPendingEvents = filterConsequenceEvents(rawPendingEvents, {
    cycle: s.cycle,
    turnStartYear: s.year,
    emittedEventKeys: emitted,
  }).sort(compareConsequenceEvents)

  const queuedEvents = filteredPendingEvents.map((event, index) => ({
    ...event,
    queueIndex: index + 1,
    queueTotal: filteredPendingEvents.length,
  }))

  const nextEmittedEventKeys = [
    ...new Set([
      ...emitted,
      ...filteredPendingEvents
        .filter(shouldRememberEventKey)
        .map(buildPersistentEventKey),
    ]),
  ]

  // イベントがある場合は consequence。ない場合は report を挟まず次ターン or ending。
  const nextPhase = queuedEvents.length > 0
    ? 'consequence'
    : (nextYear > 2100 ? 'completion' : 'game')
  const nextGameView = nextPhase === 'game' ? 'detail' : s.gameView
  const evalDecisionVar = buildDecisionVar({ year: s.year, sliders, rcpValue: s.rcpValue })
  const evaluationRequest = {
    stage_index: s.cycle,
    checkpoint_year: nextYear,
    period_start_year: s.year,
    period_end_year: nextYear - 1,
    decision_var: evalDecisionVar,
    simulation_rows: yearlyResults,
    language: 'ja',
  }

  return {
    decisionCycle: s.cycle,
    decisionYear: s.year,
    gameView: nextGameView,
    finalState,
    newBaselineState,
    newHistory,
    newBaselineHistory,
    newCurrentClimateHistory,
    currentClimateValues: currentClimateRun?.newState ?? s.currentClimateValues ?? INITIAL_VALUES,
    newSensitivityHistories,
    sensitivityValues: {
      1.9: lowRcpRun?.newState ?? s.sensitivityValues?.[1.9] ?? INITIAL_VALUES,
      8.5: highRcpRun?.newState ?? s.sensitivityValues?.[8.5] ?? INITIAL_VALUES,
    },
    newPolicyHistory,
    nextYear,
    nextCycle,
    nextPhase,
    queuedEvents,
    nextEmittedEventKeys,
    evaluationRequest,
    yearRange: { start_year: s.year, end_year: s.year + 24 },
  }
}

function firePostAdvanceEvaluations(setGameState, evaluationRequest, isCurrent = () => true) {
  fetch(`${API}/intermediate-evaluation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(evaluationRequest),
  })
    .then(r => r.ok ? r.json() : Promise.reject(r.status))
    .then(data => {
      if (!isCurrent()) return
      setGameState(prev => ({ ...prev, llmCommentary: data.feedback ?? '', llmLoading: false }))
    })
    .catch(() => {
      if (!isCurrent()) return
      setGameState(prev => ({ ...prev, llmLoading: false }))
    })

  fetch(`${API}/resident-council`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(evaluationRequest),
  })
    .then(r => r.ok ? r.json() : Promise.reject(r.status))
    .then(data => {
      if (!isCurrent()) return
      setGameState(prev => ({
        ...prev,
        residentCouncil: data,
        residentCouncilLoading: false,
        residentCouncilError: false,
      }))
    })
    .catch(() => {
      if (!isCurrent()) return
      setGameState(prev => ({
        ...prev,
        residentCouncilLoading: false,
        residentCouncilError: true,
      }))
    })
}

function commitAdvancePackage(setGameState, pkg) {
  emit('phase_leave', { phase: 'intent_survey', next_phase: pkg.nextPhase }, { source: 'system' })
  setLogContext({
    phase: pkg.nextPhase,
    cycle: pkg.nextCycle,
    year: pkg.nextYear,
    gameView: pkg.gameView,
  })
  emit('phase_enter', { phase: pkg.nextPhase }, { source: 'system' })

  // 住民反応・中間評価はシミュレーション完了時点で既に起動済み。
  // ここでは結果を消さず、画面遷移だけ行う。
  setGameState(prev => ({
    ...prev,
    loading: false,
    intentSurveyOpen: false,
    intentSurveySubmitted: false,
    intentSurveyCycle: null,
    intentSurveyYear: null,
    advanceResultReady: false,
    llmCommentary: prev.llmCommentary ?? '',
    llmLoading: prev.llmLoading,
    residentCouncil: prev.residentCouncil,
    residentCouncilLoading: prev.residentCouncilLoading,
    residentCouncilError: prev.residentCouncilError,
    residentInterviews: prev.residentInterviews ?? {},
    residentInterviewCounts: prev.residentInterviewCounts ?? {},
    residentInterviewLoading: prev.residentInterviewLoading ?? {},
    lastEvaluationRequest: pkg.evaluationRequest ?? prev.lastEvaluationRequest,
    currentValues: pkg.finalState,
    baselineValues: pkg.newBaselineState,
    history: pkg.newHistory,
    baselineHistory: pkg.newBaselineHistory,
    currentClimateHistory: pkg.newCurrentClimateHistory ?? prev.currentClimateHistory ?? [],
    currentClimateValues: pkg.currentClimateValues ?? prev.currentClimateValues ?? INITIAL_VALUES,
    sensitivityHistories: pkg.newSensitivityHistories ?? prev.sensitivityHistories,
    sensitivityValues: pkg.sensitivityValues ?? prev.sensitivityValues,
    policyHistory: pkg.newPolicyHistory,
    year: pkg.nextYear,
    cycle: pkg.nextCycle,
    phase: pkg.nextPhase,
    gameView: pkg.gameView ?? prev.gameView,
    pendingEvents: pkg.queuedEvents,
    emittedEventKeys: pkg.nextEmittedEventKeys,
  }))
}

export function useSimulation() {
  const [gameState, setGameState] = useState({
    phase: 'entry',       // 'entry' | 'game' | 'consequence' | 'completion' | 'ending'
    year: 2026,
    cycle: 1,
    userName: '',
    teamName: '',
    mode: 'upstream',     // 'upstream' | 'downstream' | 'both'
    rcpValue: 4.5,
    modelOverrides: {},
    modelLocked: false,
    currentValues: INITIAL_VALUES,
    baselineValues: INITIAL_VALUES,
    history: [],          // [{year, ...indicators}] accumulated across all cycles
    baselineHistory: [],
    currentClimateHistory: [],
    currentClimateValues: INITIAL_VALUES,
    sensitivityHistories: { 1.9: [], 8.5: [] },
    sensitivityValues: { 1.9: INITIAL_VALUES, 8.5: INITIAL_VALUES },
    policyHistory: [],    // [{year, sliders}] completed policy allocations
    blockScores: [],
    pendingEvents: [],
    emittedEventKeys: [],
    llmCommentary: '',
    llmLoading: false,
    residentCouncil: null,
    residentCouncilLoading: false,
    residentCouncilError: false,
    residentInterviews: {},
    residentInterviewCounts: {},
    residentInterviewLoading: {},
    lastEvaluationRequest: null,
    gameView: 'simple',
    introDismissed: false,
    loading: false,
    error: null,
    exportDone: false,
    exportError: null,
    exportFilename: null,
    exportPath: null,
    surveyAnswers: null,
    surveySubmitted: false,
    exportSaving: false,
    intentSurveyOpen: false,
    intentSurveySubmitted: false,
    intentSurveyCycle: null,
    intentSurveyYear: null,
    advanceResultReady: false,
    entryMountId: 0,
  })

  const intentSurveySubmittedRef = useRef(false)
  const pendingAdvanceRef = useRef(null)
  const advancingSlidersRef = useRef(null)
  const advancingMetaRef = useRef(null)
  const advanceRequestIdRef = useRef(0)
  const modelSettingsRef = useRef({ overrides: {}, locked: false })

  const startGame = useCallback(({ userName, teamName, mode, rcpValue, ethicsConsentAt }) => {
    const order = []
    modelSettingsRef.current = { overrides: {}, locked: false }
    void wakeGpu()
    confirmSessionStart({
      userName,
      teamName,
      mode,
      rcpValue,
      ethicsConsentAt,
    })
    setGameState(s => ({
      ...s,
      phase: 'game',
      userName,
      teamName,
      mode,
      rcpValue,
      modelOverrides: {},
      modelLocked: false,
      currentValues: INITIAL_VALUES,
      baselineValues: INITIAL_VALUES,
      history: [],
      baselineHistory: [],
      currentClimateHistory: [],
      currentClimateValues: INITIAL_VALUES,
      sensitivityHistories: { 1.9: [], 8.5: [] },
      sensitivityValues: { 1.9: INITIAL_VALUES, 8.5: INITIAL_VALUES },
      policyHistory: [],
      emittedEventKeys: [],
      llmCommentary: '',
      llmLoading: false,
      residentCouncil: null,
      residentCouncilLoading: false,
      residentCouncilError: false,
      residentInterviews: {},
      residentInterviewCounts: {},
      residentInterviewLoading: {},
      lastEvaluationRequest: null,
      year: 2026,
      cycle: 1,
      exogenousOrder: order,
      gameView: 'simple',
      introDismissed: false,
      exportDone: false,
      exportError: null,
      exportFilename: null,
      exportPath: null,
      surveyAnswers: null,
      surveySubmitted: false,
      exportSaving: false,
      error: null,
      intentSurveyOpen: false,
      intentSurveySubmitted: false,
      intentSurveyCycle: null,
      intentSurveyYear: null,
      advanceResultReady: false,
    }))
  }, [])

  const saveModelOverrides = useCallback((values) => {
    if (gameState.phase !== 'game' || modelSettingsRef.current.locked) return
    const overrides = { ...values }
    modelSettingsRef.current.overrides = overrides
    setGameState(previous => ({ ...previous, modelOverrides: overrides }))
  }, [gameState.phase])

  const tryCommitAdvance = useCallback(() => {
    if (!intentSurveySubmittedRef.current || !pendingAdvanceRef.current) return
    const pkg = pendingAdvanceRef.current
    const meta = advancingMetaRef.current
    pendingAdvanceRef.current = null
    intentSurveySubmittedRef.current = false

    const policyPoints = meta?.policyPoints ? { ...meta.policyPoints } : null
    const period = meta?.period ?? pkg.yearRange
    const cycle = meta?.cycle ?? pkg.decisionCycle
    const year = meta?.year ?? pkg.decisionYear

    // 「回答して進む」確定時に、シミュレーション実行・政策配分を操作ログへ記録する。
    // （「25年進める」直後や「戻る」では記録しない）
    if (policyPoints) {
      emit('advance_cycle_click', {
        cycle,
        sliders: policyPoints,
        policy_points: policyPoints,
        available_budget_points: meta?.availableBudgetPoints ?? null,
        used_policy_points: meta?.usedPolicyPoints ?? null,
        period,
        confirmed_via: 'intent_survey_submit',
      }, {
        context: {
          phase: 'intent_survey',
          cycle,
          year,
          gameView: pkg.gameView,
        },
      })
      recordPolicyAllocation({
        cycle,
        year,
        policyPoints,
        availableBudgetPoints: meta?.availableBudgetPoints ?? null,
        usedPolicyPoints: meta?.usedPolicyPoints ?? null,
        period,
      })
    }

    emit('advance_cycle_succeeded', {
      cycle: pkg.decisionCycle,
      year_range: pkg.yearRange,
      next_phase: pkg.nextPhase,
      confirmed_via: 'intent_survey_submit',
    }, {
      context: {
        phase: 'intent_survey',
        cycle: pkg.decisionCycle,
        year: pkg.decisionYear,
        gameView: pkg.gameView,
      },
    })

    advancingSlidersRef.current = null
    advancingMetaRef.current = null
    commitAdvancePackage(setGameState, pkg)
  }, [])

  const cancelIntentSurvey = useCallback(() => {
    if (intentSurveySubmittedRef.current) return

    advanceRequestIdRef.current += 1
    pendingAdvanceRef.current = null
    intentSurveySubmittedRef.current = false
    advancingSlidersRef.current = null
    advancingMetaRef.current = null

    const cycle = gameState.intentSurveyCycle ?? gameState.cycle
    const year = gameState.intentSurveyYear ?? gameState.year
    emit('intent_survey_cancelled', {
      cycle,
      year_range: { start_year: year, end_year: year + 24 },
    })
    setLogContext({
      phase: 'game',
      cycle: gameState.cycle,
      year: gameState.year,
      gameView: gameState.gameView,
    })
    setGameState(prev => ({
      ...prev,
      loading: false,
      error: null,
      intentSurveyOpen: false,
      intentSurveySubmitted: false,
      intentSurveyCycle: null,
      intentSurveyYear: null,
      advanceResultReady: false,
      llmLoading: false,
      residentCouncilLoading: false,
      llmCommentary: '',
      residentCouncil: null,
      residentCouncilError: false,
    }))
  }, [
    gameState.cycle,
    gameState.gameView,
    gameState.intentSurveyCycle,
    gameState.intentSurveyYear,
    gameState.year,
  ])

  const submitIntentSurvey = useCallback((answers) => {
    const cycle = gameState.intentSurveyCycle ?? gameState.cycle
    const year = gameState.intentSurveyYear ?? gameState.year
    const payload = buildIntentSurveyPayload({
      answers,
      cycle,
      year,
      sliders: advancingSlidersRef.current,
    })
    recordIntentSurveySubmission(payload)
    intentSurveySubmittedRef.current = true
    setGameState(s => ({ ...s, intentSurveySubmitted: true }))
    tryCommitAdvance()
  }, [gameState.cycle, gameState.intentSurveyCycle, gameState.intentSurveyYear, gameState.year, tryCommitAdvance])

  const advanceCycle = useCallback(async (sliders) => {
    const s = gameState
    if (s.phase !== 'game' || s.loading) return
    const settings = modelSettingsRef.current
    if (!settings.locked) {
      settings.locked = true
      lockModelSettings(settings.overrides)
    }
    const modelOverrides = settings.overrides
    const requestId = ++advanceRequestIdRef.current
    intentSurveySubmittedRef.current = false
    pendingAdvanceRef.current = null
    advancingSlidersRef.current = { ...sliders }

    const budgetRows = buildBudgetRows(s.policyHistory ?? [], s.history ?? [], {
      year: s.year,
      sliders,
    })
    const budgetRow = budgetRows[budgetRows.length - 1]
    const period = { start_year: s.year, end_year: s.year + 24 }
    const policyPoints = { ...sliders }
    advancingMetaRef.current = {
      cycle: s.cycle,
      year: s.year,
      policyPoints,
      availableBudgetPoints: budgetRow?.availableBudgetPoints ?? null,
      usedPolicyPoints: budgetRow?.usedPolicyPoints ?? null,
      period,
    }

    setGameState(prev => ({
      ...prev,
      modelLocked: true,
      loading: true,
      error: null,
      intentSurveyOpen: true,
      intentSurveySubmitted: false,
      intentSurveyCycle: s.cycle,
      intentSurveyYear: s.year,
      advanceResultReady: false,
    }))
    setLogContext({
      phase: 'intent_survey',
      cycle: s.cycle,
      year: s.year,
      gameView: s.gameView,
    })
    emit('intent_survey_open', {
      cycle: s.cycle,
      year_range: period,
    })

    try {
      const selectedRcp = s.rcpValue === 'composite' ? 4.5 : Number(s.rcpValue)
      const sensitivityRcps = s.rcpValue === 'composite' ? [1.9, 8.5] : []
      const runs = await Promise.all([
        advance25Years({
          currentValues: s.currentValues,
          sliders,
          year: s.year,
          scenarioName: `${s.userName}_${s.mode}_cycle${s.cycle}`,
          userName: s.userName,
          rcpValue: selectedRcp,
          modelOverrides,
          policyHistory: s.policyHistory ?? [],
          history: s.history ?? [],
        }),
        advance25Years({
          currentValues: s.baselineValues ?? INITIAL_VALUES,
          sliders: ZERO_SLIDERS,
          year: s.year,
          scenarioName: `${s.userName}_baseline_cycle${s.cycle}`,
          userName: s.userName,
          rcpValue: selectedRcp,
          modelOverrides,
          policyHistory: [],
          history: s.baselineHistory ?? [],
        }),
        advance25Years({
          currentValues: s.currentClimateValues ?? INITIAL_VALUES,
          sliders: ZERO_SLIDERS,
          year: s.year,
          scenarioName: `${s.userName}_current_climate_cycle${s.cycle}`,
          userName: s.userName,
          rcpValue: 0,
          modelOverrides,
          policyHistory: [],
          history: s.currentClimateHistory ?? [],
        }),
        ...sensitivityRcps.map(rcp => advance25Years({
          currentValues: s.sensitivityValues?.[rcp] ?? INITIAL_VALUES,
          sliders,
          year: s.year,
          scenarioName: `${s.userName}_sensitivity_${rcp}_cycle${s.cycle}`,
          userName: s.userName,
          rcpValue: rcp,
          modelOverrides,
          policyHistory: s.policyHistory ?? [],
          history: s.sensitivityHistories?.[rcp] ?? [],
        })),
      ])

      // 「戻る」でキャンセルされた場合は結果を捨てる
      if (requestId !== advanceRequestIdRef.current) return

      const [scenarioRun, baselineRun, currentClimateRun, ...sensitivityRuns] = runs
      const lowRcpRun = sensitivityRuns[0]
      const highRcpRun = sensitivityRuns[1]

      const pkg = buildAdvancePackage({
        s,
        sliders,
        scenarioRun,
        baselineRun,
        currentClimateRun,
        lowRcpRun,
        highRcpRun,
      })

      pendingAdvanceRef.current = pkg
      setGameState(prev => ({
        ...prev,
        advanceResultReady: true,
        loading: true,
        lastEvaluationRequest: pkg.evaluationRequest,
        llmCommentary: '',
        llmLoading: true,
        residentCouncil: null,
        residentCouncilLoading: true,
        residentCouncilError: false,
        residentInterviews: {},
        residentInterviewCounts: {},
        residentInterviewLoading: {},
      }))
      firePostAdvanceEvaluations(
        setGameState,
        pkg.evaluationRequest,
        () => requestId === advanceRequestIdRef.current,
      )
      tryCommitAdvance()
    } catch (err) {
      if (requestId !== advanceRequestIdRef.current) return
      pendingAdvanceRef.current = null
      intentSurveySubmittedRef.current = false
      advancingSlidersRef.current = null
      advancingMetaRef.current = null
      // 確定前の失敗は「実行した」記録にしない（戻る後の再試行と区別するため）
      setLogContext({
        phase: 'game',
        cycle: s.cycle,
        year: s.year,
        gameView: s.gameView,
      })
      setGameState(prev => ({
        ...prev,
        loading: false,
        error: err.message,
        intentSurveyOpen: false,
        intentSurveySubmitted: false,
        advanceResultReady: false,
        llmLoading: false,
        residentCouncilLoading: false,
      }))
    }
  }, [gameState, tryCommitAdvance])

  const requestResidentInterview = useCallback(async (personaKey, score) => {
    const request = gameState.lastEvaluationRequest
    if (!request || !personaKey) return
    emit('resident_interview_request', {
      persona_key: personaKey,
      score,
    }, {
      context: {
        phase: gameState.phase,
        cycle: gameState.cycle,
        year: gameState.year,
        gameView: gameState.gameView,
      },
    })
    const interviewIndex = (gameState.residentInterviewCounts?.[personaKey] ?? 0) + 1
    const focusOptions = ['lived_event', 'policy_effect', 'future_outlook']
    const interviewFocus = focusOptions[(interviewIndex - 1) % focusOptions.length]

    setGameState(s => ({
      ...s,
      residentInterviewCounts: {
        ...(s.residentInterviewCounts ?? {}),
        [personaKey]: interviewIndex,
      },
      residentInterviewLoading: { ...(s.residentInterviewLoading ?? {}), [personaKey]: true },
    }))

    try {
      const res = await fetch(`${API}/resident-interview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...request,
          persona_key: personaKey,
          score,
          interview_index: interviewIndex,
          interview_focus: interviewFocus,
        }),
      })
      if (!res.ok) throw new Error(String(res.status))
      const data = await res.json()
      setGameState(s => ({
        ...s,
        residentInterviews: {
          ...(s.residentInterviews ?? {}),
          [personaKey]: data.detailed_voice ?? '',
        },
        residentInterviewLoading: { ...(s.residentInterviewLoading ?? {}), [personaKey]: false },
      }))
    } catch {
      setGameState(s => ({
        ...s,
        residentInterviewLoading: { ...(s.residentInterviewLoading ?? {}), [personaKey]: false },
      }))
    }
  }, [gameState])

  const runExport = useCallback(async (trigger = 'on_restart', force = false) => {
    setGameState(s => ({ ...s, exportSaving: true }))
    const result = await exportSessionJson({
      policyHistory: gameState.policyHistory ?? [],
      history: gameState.history ?? [],
      currentClimateHistory: gameState.currentClimateHistory ?? [],
      cycleCount: Math.max(1, (gameState.cycle ?? 1) - 1),
      endedAtYear: 2100,
      trigger,
      force,
    })
    setGameState(s => ({
      ...s,
      exportSaving: false,
      exportDone: isExportDone() || Boolean(result.ok && !result.skipped),
      exportError: result.ok ? null : (result.error || getExportError()),
      exportFilename: result.filename || s.exportFilename,
      exportPath: result.path || s.exportPath || null,
    }))
    return result
  }, [gameState.policyHistory, gameState.history, gameState.currentClimateHistory, gameState.cycle])

  const retryExportLog = useCallback(() => runExport('manual_retry', true), [runExport])

  const openSurvey = useCallback(() => {
    emit('survey_opened', {})
    emit('phase_leave', { phase: gameState.phase, next_phase: 'survey' }, { source: 'system' })
    setLogContext({ phase: 'survey' })
    emit('phase_enter', { phase: 'survey' }, { source: 'system' })
    setGameState(s => ({ ...s, phase: 'survey' }))
  }, [gameState.phase])

  const submitSurvey = useCallback((answers) => {
    const payload = buildSurveyPayload(answers)
    recordSurveySubmission(payload)
    setGameState(s => ({
      ...s,
      surveyAnswers: answers,
      surveySubmitted: true,
    }))
  }, [])

  const cancelSurvey = useCallback((answers) => {
    emit('survey_cancelled', {})
    emit('phase_leave', { phase: 'survey', next_phase: 'ending' }, { source: 'system' })
    setLogContext({ phase: 'ending' })
    emit('phase_enter', { phase: 'ending' }, { source: 'system' })
    setGameState(s => ({ ...s, phase: 'ending', surveyAnswers: answers }))
  }, [])

  const dismissReport = useCallback(() => {
    emit('report_dismiss', { cycle: gameState.cycle }, {
      context: {
        phase: 'report',
        cycle: gameState.cycle,
        year: gameState.year,
      },
    })
    const nextPhase = gameState.year > 2100 ? 'completion' : 'game'
    emit('phase_leave', { phase: 'report', next_phase: nextPhase }, { source: 'system' })
    setLogContext({
      phase: nextPhase,
      cycle: gameState.cycle,
      year: gameState.year,
      gameView: nextPhase === 'game' ? 'detail' : null,
    })
    emit('phase_enter', { phase: nextPhase }, { source: 'system' })
    setGameState(s => ({
      ...s,
      phase: nextPhase,
      gameView: nextPhase === 'game' ? 'detail' : s.gameView,
    }))
  }, [gameState.cycle, gameState.year])

  const showComparison = useCallback(() => {
    emit('comparison_open', {})
    emit('phase_leave', { phase: 'ending', next_phase: 'comparison' }, { source: 'system' })
    setLogContext({ phase: 'comparison' })
    emit('phase_enter', { phase: 'comparison' }, { source: 'system' })
    setGameState(s => ({ ...s, phase: 'comparison' }))
  }, [])

  const openFinalDetails = useCallback(() => {
    emit('final_details_open', {})
    emit('phase_leave', { phase: 'ending', next_phase: 'final_detail' }, { source: 'system' })
    setLogContext({ phase: 'final_detail', cycle: gameState.cycle, year: gameState.year, gameView: 'detail' })
    emit('phase_enter', { phase: 'final_detail' }, { source: 'system' })
    setGameState(s => ({ ...s, phase: 'final_detail' }))
  }, [gameState.cycle, gameState.year])

  const openScenarioExploration = useCallback(() => {
    emit('scenario_exploration_open', {})
    emit('phase_leave', { phase: 'ending', next_phase: 'scenario_exploration' }, { source: 'system' })
    setLogContext({ phase: 'scenario_exploration', cycle: gameState.cycle, year: gameState.year })
    emit('phase_enter', { phase: 'scenario_exploration' }, { source: 'system' })
    setGameState(s => ({ ...s, phase: 'scenario_exploration' }))
  }, [gameState.cycle, gameState.year])

  const backFromScenarioExploration = useCallback(() => {
    emit('scenario_exploration_back', {})
    emit('phase_leave', { phase: 'scenario_exploration', next_phase: 'ending' }, { source: 'system' })
    setLogContext({ phase: 'ending', cycle: gameState.cycle, year: gameState.year })
    emit('phase_enter', { phase: 'ending' }, { source: 'system' })
    setGameState(s => ({ ...s, phase: 'ending' }))
  }, [gameState.cycle, gameState.year])

  const backFromFinalDetails = useCallback(() => {
    emit('final_details_back', {})
    emit('phase_leave', { phase: 'final_detail', next_phase: 'ending' }, { source: 'system' })
    setLogContext({ phase: 'ending', cycle: gameState.cycle, year: gameState.year })
    emit('phase_enter', { phase: 'ending' }, { source: 'system' })
    setGameState(s => ({ ...s, phase: 'ending' }))
  }, [gameState.cycle, gameState.year])

  const backToEnding = useCallback(() => {
    emit('comparison_back', {})
    emit('phase_leave', { phase: 'comparison', next_phase: 'ending' }, { source: 'system' })
    setLogContext({ phase: 'ending' })
    emit('phase_enter', { phase: 'ending' }, { source: 'system' })
    setGameState(s => ({ ...s, phase: 'ending' }))
  }, [])

  const openResultPage = useCallback((nextPhase) => {
    const resultPhases = new Set(['ending', 'final_detail', 'scenario_exploration', 'comparison'])
    if (!resultPhases.has(nextPhase)) return
    setGameState(s => {
      if (s.phase === nextPhase) return s
      emit('result_tab_change', { from: s.phase, to: nextPhase })
      emit('phase_leave', { phase: s.phase, next_phase: nextPhase }, { source: 'user' })
      setLogContext({ phase: nextPhase, cycle: s.cycle, year: s.year })
      emit('phase_enter', { phase: nextPhase }, { source: 'user' })
      return { ...s, phase: nextPhase }
    })
  }, [])

  const setGameView = useCallback((v) => {
    setGameState(s => {
      if (s.gameView !== v) {
        emit('game_view_change', { from: s.gameView, to: v }, {
          context: {
            phase: s.phase,
            cycle: s.cycle,
            year: s.year,
            gameView: v,
          },
        })
        setLogContext({ gameView: v })
      }
      return { ...s, gameView: v }
    })
  }, [])

  const dismissIntroduction = useCallback(() => {
    emit('introduction_dismiss', {})
    setGameState(s => ({ ...s, introDismissed: true }))
  }, [])

  const dismissConsequence = useCallback(() => {
    setGameState(s => {
      const current = s.pendingEvents[0]
      emit('consequence_dismiss', {
        event_id: current?.id || current?.key || null,
        queue_index: current?.queueIndex ?? 1,
        queue_total: current?.queueTotal ?? s.pendingEvents.length,
      }, {
        context: {
          phase: 'consequence',
          cycle: s.cycle,
          year: s.year,
        },
      })
      const remaining = s.pendingEvents.slice(1)
      const nextPhase = remaining.length > 0 ? 'consequence' : (s.year > 2100 ? 'completion' : 'game')
      if (nextPhase !== 'consequence') {
        emit('phase_leave', { phase: 'consequence', next_phase: nextPhase }, { source: 'system' })
        setLogContext({ phase: nextPhase, cycle: s.cycle, year: s.year })
        emit('phase_enter', { phase: nextPhase }, { source: 'system' })
      }
      return { ...s, pendingEvents: remaining, phase: nextPhase, gameView: nextPhase === 'game' ? 'detail' : s.gameView }
    })
  }, [])

  const showFinalResults = useCallback(() => {
    emit('game_completion_continue', { year: gameState.year, cycles_completed: 3 })
    emit('phase_leave', { phase: 'completion', next_phase: 'ending' }, { source: 'system' })
    setLogContext({ phase: 'ending', cycle: gameState.cycle, year: gameState.year })
    emit('phase_enter', { phase: 'ending' }, { source: 'system' })
    setGameState(s => ({ ...s, phase: 'ending' }))
  }, [gameState.cycle, gameState.year])

  const restart = useCallback(async (trigger = 'on_restart', { nextPhase = 'entry' } = {}) => {
    emit('restart', { trigger })
    // Save operation log (including bundled survey if any) before resetting.
    const result = await runExport(trigger, false)
    if (!result.ok && !result.skipped) {
      // Stay on current phase (survey/ending) so user can retry save.
      setGameState(s => ({
        ...s,
        exportError: result.error || getExportError(),
        exportSaving: false,
      }))
      return result
    }
    resetOperationLog()
    beginEntryLogging()
    setGameState(s => ({
      ...s,
      phase: nextPhase,
      year: 2026,
      cycle: 1,
      history: [],
      baselineHistory: [],
      currentClimateHistory: [],
      policyHistory: [],
      currentValues: INITIAL_VALUES,
      baselineValues: INITIAL_VALUES,
      currentClimateValues: INITIAL_VALUES,
      sensitivityHistories: { 1.9: [], 8.5: [] },
      sensitivityValues: { 1.9: INITIAL_VALUES, 8.5: INITIAL_VALUES },
      pendingEvents: [],
      emittedEventKeys: [],
      llmCommentary: '',
      llmLoading: false,
      residentCouncil: null,
      residentCouncilLoading: false,
      residentCouncilError: false,
      residentInterviews: {},
      residentInterviewCounts: {},
      residentInterviewLoading: {},
      lastEvaluationRequest: null,
      introDismissed: false,
      exportDone: false,
      exportError: null,
      exportFilename: null,
      exportPath: null,
      surveyAnswers: null,
      surveySubmitted: false,
      exportSaving: false,
      intentSurveyOpen: false,
      intentSurveySubmitted: false,
      intentSurveyCycle: null,
      intentSurveyYear: null,
      advanceResultReady: false,
      entryMountId: (s.entryMountId ?? 0) + 1,
    }))
    return result
  }, [runExport])

  const skipSurveyAndRestart = useCallback(async () => {
    emit('survey_skipped', {})
    return restart('survey_skipped', { nextPhase: 'finished' })
  }, [restart])

  const submitSurveyAndRestart = useCallback(async (answers) => {
    const payload = buildSurveyPayload(answers)
    recordSurveySubmission(payload)
    setGameState(s => ({
      ...s,
      surveyAnswers: answers,
      surveySubmitted: true,
    }))
    return restart('survey_submitted', { nextPhase: 'finished' })
  }, [restart])

  const returnToEntry = useCallback(() => {
    setLogContext({ phase: 'entry', cycle: null, year: null, gameView: null })
    setGameState(s => ({
      ...s,
      phase: 'entry',
      entryMountId: (s.entryMountId ?? 0) + 1,
    }))
  }, [])

  return {
    gameState,
    startGame,
    advanceCycle,
    saveModelOverrides,
    submitIntentSurvey,
    cancelIntentSurvey,
    dismissReport,
    dismissConsequence,
    showFinalResults,
    restart,
    skipSurveyAndRestart,
    submitSurveyAndRestart,
    returnToEntry,
    setGameView,
    dismissIntroduction,
    requestResidentInterview,
    showComparison,
    openScenarioExploration,
    backFromScenarioExploration,
    openFinalDetails,
    backFromFinalDetails,
    backToEnding,
    openResultPage,
    openSurvey,
    submitSurvey,
    cancelSurvey,
    retryExportLog,
    logEmit: emit,
  }
}

// 笏笏 Consequence events (threshold-triggered) 笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏笏
function detectConsequenceEvent(yearlyResults) {
  if (!yearlyResults?.length) return null

  const last    = yearlyResults[yearlyResults.length - 1]
  const maxFlood = Math.max(...yearlyResults.map(r => r['Flood Damage JPY'] ?? ((r['Flood Damage'] ?? 0) * 150)))
  const minYield = Math.min(...yearlyResults.map(r => r['Crop Yield']   ?? Infinity))

  if (maxFlood >= 100_000_000) return { key: 'flood', value: maxFlood }
  if (minYield <= 2_500) return { key: 'drought', value: minYield }
  if ((last['Ecosystem Level'] ?? 100) <= 40) return { key: 'water_quality', value: last['Ecosystem Level'] }
  return null
}

function collectTurnEvents(yearlyResults = []) {
  const events = []

  yearlyResults.forEach(row => {
    const backendEvents = Array.isArray(row.events) ? row.events : (Array.isArray(row.Events) ? row.Events : [])

    backendEvents.forEach((ev, index) => {
      if (!ev || ev.category === 'urban') return

      // levee_completed は levee_20mm_step_{n} と重複しやすいので表示しない。
      // 表示する堤防イベントは levee_started と levee_20mm_step_{n} に絞る。
      if (ev.id === 'levee_completed') return

      const category = ev.category ?? 'event'
      const title = ev.title ?? 'イベント'
      const movedHouses = migrationEventHouseValue(ev, row)

      events.push({
        key: category,
        type: 'model_event',
        id: ev.id,
        year: ev.year ?? row.year,
        title,
        message: isFloodEvent(ev)
          ? explicitFloodEventMessage(
            ev,
            row,
            explicitBaselineValueForEvent(ev, row),
            explicitBaselineDiffForEvent(ev, row),
          )
          : ev.message ?? '',
        severity: ev.severity ?? 'warning',
        category,
        related_policy: ev.related_policy,
        metric: movedHouses == null ? ev.metric : 'cumulative_migrated_houses',
        value: movedHouses ?? ev.value,
        threshold: ev.threshold,
        baselineValue: explicitBaselineValueForEvent(ev, row),
        diffFromBaseline: explicitBaselineDiffForEvent(ev, row),
        cumulativeMigratedHouses: row.cumulative_migrated_houses,
        sortIndex: index,
      })
    })
  })

  return events.sort((a, b) => (a.year - b.year) || (a.sortIndex - b.sortIndex))
}

function isFloodEvent(event = {}) {
  const id = String(event.id ?? '')
  return event.category === 'flood'
    || event.metric === 'annual_flood_damage_jpy'
    || id.startsWith('flood_damage_')
    || id.startsWith('major_flood_damage_')
    || id.startsWith('large_flood_damage_')
    || id.startsWith('severe_flood_damage_')
}

function explicitFloodEventMessage(event = {}, row = {}, baselineValue, diffFromBaseline) {
  const currentDamage = Number(event.value ?? row['Flood Damage JPY'] ?? ((row['Flood Damage'] ?? 0) * 150)) || 0
  const baselineDamage = Number(baselineValue)
  const diff = Number(diffFromBaseline)
  const safeBaseline = Number.isFinite(baselineDamage) ? baselineDamage : Number(event.baselineValue) || 0
  const safeDiff = Number.isFinite(diff) ? diff : safeBaseline - currentDamage

  if (safeDiff >= 0) {
    return (
      `この年の洪水被害額は${formatJpyInline(currentDamage)}でした。` +
      `同じ雨が何も対策しなかった流域に降った場合の被害額${formatJpyInline(safeBaseline)}と比べると、` +
      `${formatJpyInline(safeDiff)}の被害を抑えています。`
    )
  }

  return (
    `この年の洪水被害額は${formatJpyInline(currentDamage)}でした。` +
    `同じ雨が何も対策しなかった流域に降った場合の被害額${formatJpyInline(safeBaseline)}と比べると、` +
    `${formatJpyInline(Math.abs(safeDiff))}被害が増えています。`
  )
}

function collectPolicyStartEvents(sliders = {}, policyHistory = [], year) {
  const previousUse = new Set()
  policyHistory.forEach(entry => {
    Object.entries(entry?.sliders ?? {}).forEach(([key, value]) => {
      if (sliderToBackend(key, value) > 0) previousUse.add(key)
    })
  })

  const policyEvents = buildPolicyStartEvents(sliders, policyHistory)
  return Object.entries(policyEvents).flatMap(([key, event], index) => {
    if (previousUse.has(key) || sliderToBackend(key, sliders[key] ?? 0) <= 0) return []
    return [{
      key: 'policy_effect',
      type: 'model_event',
      id: event.id,
      year,
      title: event.title,
      message: event.message,
      severity: 'success',
      category: 'policy_effect',
      related_policy: key,
      metric: event.metric,
      value: event.value,
      sortIndex: -100 + index,
    }]
  })
}

function buildPolicyStartEvents(sliders = {}, policyHistory = []) {
  const migrationMana = sliderToBackend('house_migration_amount', sliders.house_migration_amount ?? 0)
  const paddyMana = sliderToBackend('paddy_dam_construction_cost', sliders.paddy_dam_construction_cost ?? 0)
  const previousMigrationMana = getCumulativePolicyMana(policyHistory, 'house_migration_amount')
  const housesPerTurnMana = MANA_JPY_PER_YEAR * TURN_YEARS / COST_PER_MIGRATION
  const movedHouses = Math.round(migrationMana * housesPerTurnMana)
  const exposureReductionPct = Math.min(100, (movedHouses / 10_000) * 100)
  const previousChargeable = Math.max(0, previousMigrationMana - MIGRATION_INFRA_PENALTY_START_MANA)
  const nextChargeable = Math.max(0, previousMigrationMana + migrationMana - MIGRATION_INFRA_PENALTY_START_MANA)
  const migrationBudgetPenalty = (nextChargeable - previousChargeable) * housesPerTurnMana * INFRA_COST_PER_MIGRATED_HOUSE_PER_YEAR / MANA_JPY_PER_YEAR
  const paddyAreaHa = Math.round(paddyMana * MANA_JPY_PER_YEAR * TURN_YEARS / 1_000_000 / 1.5)
  const paddyLevelMm = Math.min(10, paddyAreaHa / 2000 * 10)

  return {
    planting_trees_amount: {
      id: 'forest_investment_started',
      title: '植林・森林保全を開始しました',
      message: '植林は約30年遅れて効果が出ます。2026年に始めた分は2056年のターン開始後に、保水力と生態系の改善イベントとして表示されます。',
    },
    house_migration_amount: {
      id: 'relocation_effect_started',
      metric: 'projected_moved_houses',
      value: movedHouses,
      title: '住宅移転を開始しました',
      message: `この25年で約${movedHouses.toLocaleString()}戸を高リスク区域から移転します。浸水にさらされる住宅は約${exposureReductionPct.toFixed(1)}%減り、大雨時の洪水被害を直接下げます。一方で将来の公共インフラ維持費により、次ターン以降の予算制約は約${migrationBudgetPenalty.toFixed(2)}ポイント悪化します。`,
    },
    dam_levee_construction_cost: {
      id: 'levee_started',
      title: '堤防・河川改修を開始しました',
      message: '累積投資が進み、防御水準が20mm上がるごとにイベントを表示します。20mm強化ごとに、代表的な180mm豪雨の越流水を約25%減らします。',
    },
    paddy_dam_construction_cost: {
      id: 'paddy_dam_started',
      metric: 'projected_paddy_area_ha',
      value: paddyAreaHa,
      title: '田んぼダムを開始しました',
      message: `この25年で約${paddyAreaHa.toLocaleString()}ha、貯留効果は約${paddyLevelMm.toFixed(1)}mm分増えます。収量への影響は、導入面積と設定した最大収量損失率で決まります。`,
    },
    capacity_building_cost: {
      id: 'resident_capacity_started',
      title: '避難訓練を開始しました',
      message: '継続すると10から15年ほどで住民対応力の閾値を超えます。避難判断と初動対応が改善し、中小規模の浸水被害を抑えやすくなります。',
    },
    agricultural_RnD_cost: {
      id: 'rnd_started',
      title: '農業R&Dを開始しました',
      message: '高温対応品種と栽培技術の研究を始めます。高温耐性が0.2℃分上がるたびにイベントを表示し、作物生産高の低下を抑えます。',
    },
  }
}
function dedupeEvents(events = []) {
  const seen = new Set()
  return events.filter(event => {
    const key = `${event.year}:${event.id ?? event.key}:${event.category ?? ''}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function getEventId(event = {}) {
  return String(event.id ?? event.key ?? event.title ?? '')
}

function getEventYear(event = {}, fallbackYear = 2026) {
  const year = Number(event.year)
  return Number.isFinite(year) ? year : fallbackYear
}

function getTurnIndexByYear(year) {
  if (year <= 2050) return 1
  if (year <= 2075) return 2
  return 3
}

function isExtremeRainEventId(id) {
  // extreme_rain_record_ は extreme_rain_ でも始まるため、先に明示する。
  if (id.startsWith('extreme_rain_record_')) return true

  // extreme_rain_frequency_ は意味が重複するので表示しない。
  // startsWith('extreme_rain_') だけだと誤って通してしまう。
  if (id.startsWith('extreme_rain_frequency_')) return false

  return id.startsWith('extreme_rain_')
}

function isHiddenEventId(id) {
  if (id.startsWith('heavy_rain_')) return true
  // MayFest 2026: extreme rainfall is shown only through flood damage events.
  if (id.startsWith('extreme_rain_') || id.startsWith('extreme_rain_record_')) return true
  if (id.startsWith('extreme_rain_frequency_')) return true

  if (id === 'budget_low') return true
  if (id === 'budget_critical') return true
  if (id === 'migration_budget_pressure') return true

  if (id === 'resident_capacity_low_turn2_summary') return false
  if (id === 'high_risk_houses_unmanaged_turn2_summary') return false

  // 末尾に _{year} が付く場合と、付かない場合の両方を落とす。
  if (id === 'resident_capacity_low') return true
  if (id.startsWith('resident_capacity_low_')) return true

  if (id === 'high_risk_houses_unmanaged') return true
  if (id.startsWith('high_risk_houses_unmanaged_')) return true

  return false
}

function getOncePerTurnGroup(id) {
  if (id.startsWith('flood_policy_gap_')) return 'flood_policy_gap'

  if (id.startsWith('crop_production_low')) return 'crop_production'
  if (id.startsWith('crop_production_critical')) return 'crop_production'
  if (id.startsWith('crop_production_avoided')) return 'crop_production'

  if (id.startsWith('ecosystem_low')) return 'ecosystem'
  if (id.startsWith('ecosystem_critical')) return 'ecosystem'
  if (id.startsWith('ecosystem_decline_avoided')) return 'ecosystem'

  if (id.startsWith('forest_area_low')) return 'forest'
  if (id.startsWith('forest_degradation')) return 'forest'
  if (id === 'forest_policy_needed') return 'forest'

  return null
}

function migrationEventHouseValue(event = {}, row = {}) {
  const id = String(event.id ?? '')
  if (
    id === 'house_migration_started' ||
    id === 'relocation_effect_started' ||
    id.startsWith('house_migration_step_') ||
    id === 'house_migration_near_cap'
  ) {
    const houses = Number(row.cumulative_migrated_houses)
    return Number.isFinite(houses) ? houses : null
  }
  return null
}

function explicitBaselineValueForEvent(event = {}, row = {}) {
  const id = String(event.id ?? '')
  if (isFloodEvent(event)) {
    return row['Baseline Flood Damage JPY (explicit)'] ?? event.baselineValue
  }
  if (id.startsWith('crop_production_')) {
    return row['Baseline Crop Yield (explicit)'] ?? event.baselineValue
  }
  if (id.startsWith('ecosystem_')) {
    return row['Baseline Ecosystem Level (explicit)'] ?? event.baselineValue
  }
  return event.baselineValue
}

function explicitBaselineDiffForEvent(event = {}, row = {}) {
  const id = String(event.id ?? '')
  if (isFloodEvent(event)) {
    return row['Damage Difference JPY (baseline - scenario)'] ?? event.diffFromBaseline
  }
  if (id.startsWith('crop_production_')) {
    return row['Crop Yield Difference (scenario - baseline)'] ?? event.diffFromBaseline
  }
  if (id.startsWith('ecosystem_')) {
    return row['Ecosystem Difference (scenario - baseline)'] ?? event.diffFromBaseline
  }
  return event.diffFromBaseline
}

function isOneShotEventId(id) {
  const exactOneShotIds = new Set([
    'paddy_dam_started',
    'paddy_dam_5mm',
    'paddy_dam_full',

    'rnd_started',

    'forest_effect_started',
    'forest_effect_100ha',
    'forest_effect_300ha',

    'resident_capacity_improved',
    'resident_capacity_high',
    'resident_capacity_turn_effect',
    'resident_capacity_near_cap',
    'house_migration_started',
    'house_migration_near_cap',
    'rnd_tolerance_near_cap',

    // policy start events from the frontend
    'forest_investment_started',
    'relocation_effect_started',
    'levee_started',
    'resident_capacity_started',
  ])

  if (exactOneShotIds.has(id)) return true
  if (/^house_migration_step_\d+point$/.test(id)) return true
  if (/^levee_20mm_step_\d+$/.test(id)) return true
  if (/^rnd_tolerance_improved_\d+$/.test(id)) return true
  if (/^rnd_tolerance_step_\d+$/.test(id)) return true

  return false
}

function buildPersistentEventKey(event = {}) {
  const id = getEventId(event)

  if (event.type === 'consequence') {
    return event.key
  }

  if (isOneShotEventId(id)) {
    return `oneshot:${id}`
  }

  return `${event.type ?? 'event'}:${id}`
}

function shouldRememberEventKey(event = {}) {
  const id = getEventId(event)

  if (event.type === 'consequence') return true
  if (isOneShotEventId(id)) return true

  return false
}

function filterConsequenceEvents(events = [], options = {}) {
  const {
    cycle = 1,
    turnStartYear = 2026,
    emittedEventKeys = new Set(),
  } = options

  const usedTurnGroups = new Set()
  const filtered = []

  events.forEach(event => {
    const id = getEventId(event)
    const year = getEventYear(event, turnStartYear)
    const turnIndex = getTurnIndexByYear(year)

    if (!id) return

    // 1. 表示しないイベントを先に落とす。
    // extreme_rain_frequency_ のように extreme_rain_ で始まるが不要なものを確実に除外する。
    if (isHiddenEventId(id)) {
      return
    }

    // 2. MayFest 2026: heavy-rain records are consolidated into flood damage display.
    if (isExtremeRainEventId(id)) {
      filtered.push(event)
      return
    }

    // 3. 農業生産低下イベントは早すぎる発火を防ぐ
    // 2026年時点などで出ると不自然なので、2050年より前は表示しない
    if (
      year < 2050 &&
      (id.startsWith('crop_production_low') || id.startsWith('crop_production_critical'))
    ) {
      return
    }

    // 4. 一度きりの政策効果イベント
    if (isOneShotEventId(id)) {
      const persistentKey = `oneshot:${id}`
      if (emittedEventKeys.has(persistentKey)) return

      filtered.push(event)
      return
    }

    // 5. 洪水・農業・生態系・森林・政策不足は1ターン1回まで
    const group = getOncePerTurnGroup(id)
    if (group) {
      const turnGroupKey = `${group}:turn${turnIndex}`

      if (usedTurnGroups.has(turnGroupKey)) return
      usedTurnGroups.add(turnGroupKey)

      filtered.push(event)
      return
    }

    // 6. その他はそのまま通す
    filtered.push(event)
  })

  return filtered
}

function compareConsequenceEvents(a, b) {
  const ay = getEventYear(a, a?.year ?? 0)
  const by = getEventYear(b, b?.year ?? 0)
  if (ay !== by) return ay - by

  const ap = getEventDisplayPriority(getEventId(a))
  const bp = getEventDisplayPriority(getEventId(b))
  if (ap !== bp) return ap - bp

  return (a.sortIndex ?? 0) - (b.sortIndex ?? 0)
}

function getEventDisplayPriority(id = '') {
  if (id === 'forest_investment_started') return -20
  if (id === 'relocation_effect_started') return -19
  if (id === 'levee_started') return -18
  if (id === 'paddy_dam_started') return -17
  if (id === 'resident_capacity_started') return -16
  if (id === 'rnd_started') return -15

  if (isExtremeRainEventId(id) || id.startsWith('heavy_rain_')) return 0
  if (id.startsWith('flood_damage_') || id.startsWith('major_flood_damage_') || id.startsWith('severe_flood_damage_')) return 10
  if (id === 'resident_capacity_low_turn2_summary') return 20
  if (id === 'high_risk_houses_unmanaged_turn2_summary') return 21

  return 50
}

function applyExogenousEffect(state, key) {
  if (key === 'wildfire') {
    return { ...state, forest_area: (state.forest_area ?? 0) * 0.85 }
  }
  if (key === 'tech_breakthrough') {
    return {
      ...state,
      high_temp_tolerance_level: (state.high_temp_tolerance_level ?? 0) + 0.15,
      available_water:           (state.available_water           ?? 0) + 300,
    }
  }
  return state
}
