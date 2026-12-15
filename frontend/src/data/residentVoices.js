const ENGLISH_RESIDENTS = [
  {
    persona_key: 'riverside_resident',
    display_name: 'Riverside resident',
    handle: '@riverside_voice',
    avatar: '🏠',
    focus: 'Flood damage, evacuation, and homes at risk',
    positive: 'The flood measures are helping. The municipality should keep funding them and inspect every evacuation route before the next major storm.',
    concerned: 'My family still lacks a reliable way out in heavy rain. The municipality should prioritize evacuation routes and relocation support before the next flood.',
    detail: 'I want the municipality to publish the remaining household risk, fix evacuation gaps, and maintain relocation support. We need a route we can trust before the river rises again.',
  },
  {
    persona_key: 'farmer',
    display_name: 'Local farmer',
    handle: '@local_farmer',
    avatar: '🧑‍🌾',
    focus: 'Harvests, water, extreme heat, and keeping farms viable',
    positive: 'The fields are responding, so the municipality should continue agricultural R&D and water support through the next planting cycle.',
    concerned: 'Harvests remain too uncertain. The municipality should prioritize heat-tolerant crops and reliable water support before the next planting season.',
    detail: 'A poor harvest changes what we can plant next year. I want the municipality to expand usable heat-adaptation support and secure water before the next planting decision.',
  },
  {
    persona_key: 'environmentalist',
    display_name: 'Environmental advocate',
    handle: '@river_ecology',
    avatar: '🌿',
    focus: 'Ecosystems, forests, water quality, and flood-control impacts',
    positive: 'Life is returning along the river. The municipality should continue forest restoration and publish habitat checks alongside flood-protection results.',
    concerned: 'Flood safety cannot come at the cost of a dead river. The municipality should review structural works and reserve funding for ecosystem recovery.',
    detail: 'I want the municipality to assess ecological impacts before structural works, fund forest and habitat recovery, and publish whether the river is actually recovering.',
  },
]

export function getEnglishResidents(council) {
  return ENGLISH_RESIDENTS.map(({ positive, concerned, ...resident }) => {
    const score = council?.scores?.[resident.persona_key]
      ?? council?.residents?.find(voice => voice.persona_key === resident.persona_key)?.score
    return {
      ...resident,
      score,
      short_voice: score >= 7 ? positive : concerned,
    }
  })
}
