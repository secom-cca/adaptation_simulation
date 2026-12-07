import { POLICY_MANA_RULES } from './budget.js'

const COPY = {
  forest_investment_started: ['Tree planting and forest conservation begin', 'New trees take about 30 years to mature. As the forest grows, it helps retain rainwater and provides habitat.'],
  forest_effect_started: ['Earlier tree planting is taking effect', 'Trees planted in earlier turns have started to mature, helping the basin retain water and support wildlife.'],
  forest_milestone: ['More planted forest has matured', 'Earlier investments in tree planting are improving water retention and supporting wildlife across the basin.'],
  levee_started: ['Levee and river improvements begin', 'Investment builds up over time. Each completed stage raises flood protection by 20 mm.'],
  levee_20mm_step_N: ['Levee protection has increased', 'Cumulative investment has raised the levees’ modeled protection level, reducing overflow during heavy rain.'],
  levee_completed: ['A stage of levee work is complete', 'The upgraded levees reduce the amount of water that can overflow during heavy rain.'],
  relocation_effect_started: ['Home relocation begins', 'Homes will be moved out of high-risk flood zones over this 25-year turn. Maintaining infrastructure in the new locations can reduce future policy budgets.'],
  house_migration_started: ['Home relocation begins', 'Moving homes out of high-risk flood zones reduces the number exposed to flooding.'],
  house_migration_step_N: ['Home relocation has progressed', 'More homes have moved out of high-risk flood zones, reducing exposure to flood damage.'],
  house_migration_near_cap: ['Home relocation is nearing its limit', 'Fewer eligible homes remain, so additional investment will have less effect.'],
  paddy_dam_started: ['Paddy-field dams are being introduced', 'Rice fields are being adapted to hold rainwater temporarily, reducing runoff during heavy rain.'],
  paddy_dam_5mm: ['Paddy-field dams are reducing runoff', 'More rice fields can now hold rainwater, increasing temporary storage across the basin.'],
  paddy_dam_full: ['Paddy-field dams reach full storage capacity', 'The available rice fields are providing the maximum modeled rainwater storage.'],
  resident_capacity_started: ['Disaster preparedness training begins', 'Evacuation drills help residents learn when to leave and how to respond during a flood.'],
  resident_capacity_turn_effect: ['Evacuation training is improving preparedness', 'After 25 years of training, residents are better prepared to respond to flooding.'],
  resident_capacity_near_cap: ['Resident preparedness is nearing its limit', 'Continued evacuation training has brought preparedness close to the maximum modeled level.'],
  resident_capacity_low: ['Residents need more flood preparedness', 'Low preparedness makes it harder to respond safely when flooding occurs.'],
  high_risk_low: ['Homes remain exposed to flooding', 'Homes in high-risk flood zones are still exposed to damage during heavy rain.'],
  high_risk_houses_unmanaged: ['Homes remain exposed to flooding', 'Homes in high-risk flood zones are still exposed to damage during heavy rain.'],
  rnd_started: ['Research on heat-tolerant crops begins', 'Agricultural R&D supports the development of crop varieties and farming techniques that withstand higher temperatures.'],
  rnd_tolerance_improved_N: ['Crops can tolerate more heat', 'Agricultural research is helping protect yields during hotter growing seasons.'],
  rnd_tolerance_near_cap: ['Crop heat tolerance is nearing its limit', 'Heat-tolerant varieties and techniques are already widely adopted, so additional research has diminishing benefits.'],
  crop_production_avoided: ['Agricultural R&D helped protect yields', 'Investment in heat-tolerant crops limited the decline compared with the same climate without policies.'],
  ecosystem_decline_avoided: ['Forest investment limited ecosystem decline', 'The ecosystem scored higher than it would have under the same climate without policies.'],
  crop_production_critical: ['Crop production is critically low', 'Low yields make it harder to sustain farming in the basin.'],
  crop_production_low: ['Crop production has declined', 'Yields have fallen below the simulation’s warning threshold.'],
  forest_area_low: ['Forest cover has declined', 'Less forest can reduce water retention and available habitat.'],
  forest_policy_needed: ['Forest cover needs attention', 'Investing in forest conservation can help protect water retention and habitat over time.'],
  ecosystem_low: ['The ecosystem index has declined', 'Conditions for the basin’s wildlife and habitats have worsened.'],
  ecosystem_critical: ['The ecosystem index is critically low', 'The basin’s habitats are under severe pressure.'],
  budget_low: ['The policy budget is shrinking', 'Fewer policy points are available for new investments.'],
  budget_critical: ['The policy budget is critically low', 'Very few policy points remain available for new investments.'],
  migration_budget_pressure: ['Relocation adds infrastructure costs', 'Maintaining infrastructure in the new locations reduces the budget available for other policies.'],
}

const METRICS = {
  projected_moved_houses: ['Homes expected to relocate over this turn', ' homes', 1, 0],
  cumulative_migrated_houses: ['Homes relocated so far', ' homes', 1, 0],
  cumulative_house_migration_mana: ['Total investment in relocation', ' pt'],
  migration_progress: ['Share of the relocation target reached', '%', 100],
  'Levee Level': ['Additional levee protection', ' mm'],
  matured_forest_area_ha: ['Planted forest that matured this year', ' ha'],
  cumulative_matured_forest_area_ha: ['Total planted forest that has matured', ' ha'],
  'Forest Area': ['Total forest area', ' ha'],
  projected_paddy_area_ha: ['Paddy fields expected to gain storage over this turn', ' ha'],
  paddy_dam_level: ['Modeled rainwater storage from paddy-field dams', ' mm'],
  'High Temp Tolerance Level': ['Gain in crop heat tolerance', ' °C'],
  'Resident capacity': ['Resident preparedness index (0–1)', ''],
  resident_capacity: ['Resident preparedness index (0–1)', ''],
  risky_house_total: ['Homes remaining in high-risk areas', ' homes', 1, 0],
  'Crop Yield': ['Crop yield', ' kg/ha'],
  crop_production_ratio: ['Crop yield relative to the initial level', '%', 100],
  'Ecosystem Level': ['Ecosystem index', '%'],
  available_budget_mana: ['Available policy budget', ' pt'],
  migration_infra_penalty_mana: ['Budget reduction for infrastructure maintenance after relocation', ' pt'],
}

export function englishEventCopy(event, canonicalId) {
  const id = String(event.id ?? event.key ?? '')
  const copy = /^forest_effect_\d+ha$/.test(id)
    ? COPY.forest_milestone
    : (COPY[id] ?? COPY[canonicalId])
  const policyName = POLICY_MANA_RULES[event.related_policy]?.labelEn
  const metric = METRICS[event.metric]
  const value = Number(event.value)
  const measurement = metric && event.value != null && Number.isFinite(value)
    ? `${metric[0]}: ${(value * (metric[2] ?? 1)).toLocaleString('en-US', { maximumFractionDigits: metric[3] ?? 2 })}${metric[1]}.`
    : ''
  return {
    title: copy?.[0] ?? (event.category === 'policy_effect' ? policyName : undefined),
    body: [copy?.[1], measurement].filter(Boolean).join(' '),
  }
}
