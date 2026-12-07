const ENGLISH_RESIDENTS = [
  {
    persona_key: 'riverside_resident',
    display_name: 'Riverside resident',
    handle: '@riverside_voice',
    avatar: '🏠',
    focus: 'Flood damage, evacuation, and homes at risk',
    positive: 'I used to brace myself every time it rained. I feel a little safer now, and I hope we can all get out in time if the river rises again.',
    concerned: 'When I hear heavy rain, I wonder whether my whole family could get out safely if the river floods.',
    detail: 'What matters to me is whether we can evacuate safely and come back to a home we can still live in. We need a route we can count on when the river rises.',
  },
  {
    persona_key: 'farmer',
    display_name: 'Local farmer',
    handle: '@local_farmer',
    avatar: '🧑‍🌾',
    focus: 'Harvests, water, extreme heat, and keeping farms viable',
    positive: 'Hot summers and water shortages are still hard on us. But I can see enough progress in the fields to think about what to plant next season.',
    concerned: 'I need to see these measures make a difference in the fields if I’m going to keep farming through the heat and water shortages.',
    detail: 'A poor harvest hits our household income and changes what we can afford to plant next season. I want to know we can bring in a crop even in a year with extreme heat or too little water.',
  },
  {
    persona_key: 'environmentalist',
    display_name: 'Environmental advocate',
    handle: '@river_ecology',
    avatar: '🌿',
    focus: 'Ecosystems, forests, water quality, and flood-control impacts',
    positive: 'It’s good to see signs of life along the river again. The woods and the river take time to recover, and I hope we keep going.',
    concerned: 'I want us to leave the next generation healthy forests and rivers as well as homes that are safe from flooding.',
    detail: 'We need to reduce flooding and keep the river, forests, and water systems connected. I’ll look for signs that habitats are recovering over time.',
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
