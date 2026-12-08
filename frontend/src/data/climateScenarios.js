const LABELS = {
  1.9: 'SSP1-1.9',
  2.6: 'SSP1-2.6',
  4.5: 'SSP2-4.5',
  6: 'SSP4-6.0',
  8.5: 'SSP5-8.5',
}

export const CLIMATE_SCENARIOS = [1.9, 4.5, 8.5]

export function climateScenarioLabel(value) {
  return LABELS[value === 'composite' ? 4.5 : Number(value)] ?? '–'
}
