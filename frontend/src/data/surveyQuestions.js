/** Post-play survey (~3 min). */

export const SURVEY_VERSION = 13

/**
 * Question keys become answers object keys.
 * research_tags document which research question each item supports.
 */
export const SURVEY_QUESTIONS = [
  {
    id: 'age_decade',
    type: 'single',
    required: true,
    research_tags: ['participant'],
    label: {
      ja: 'あなたの年代を教えてください',
      en: 'What is your age group?',
    },
    options: [
      { value: 'under_10', label: { ja: '10歳未満', en: 'Under 10' } },
      { value: '10s', label: { ja: '10代', en: 'Teens' } },
      { value: '20s', label: { ja: '20代', en: '20s' } },
      { value: '30s', label: { ja: '30代', en: '30s' } },
      { value: '40s', label: { ja: '40代', en: '40s' } },
      { value: '50s', label: { ja: '50代', en: '50s' } },
      { value: '60s_plus', label: { ja: '60代以上', en: '60+' } },
      { value: 'prefer_not', label: { ja: '答えたくない', en: 'Prefer not to say' } },
    ],
  },
  {
    id: 'affiliation',
    type: 'single',
    required: false,
    research_tags: ['participant'],
    label: {
      ja: 'ご所属を教えてください（任意）',
      en: 'What type of organization are you affiliated with? (Optional)',
    },
    options: [
      { value: 'university_or_research', label: { ja: '大学・研究機関', en: 'University or research institution' } },
      { value: 'local_government_environment', label: { ja: '地方自治体（環境部局）', en: 'Local government (environment department)' } },
      { value: 'local_government_other', label: { ja: '地方自治体（環境部局以外）', en: 'Local government (other department)' } },
      { value: 'private_company', label: { ja: '民間企業', en: 'Private company' } },
      { value: 'other', label: { ja: 'その他', en: 'Other' } },
    ],
  },
  {
    id: 'play_count',
    type: 'single',
    required: true,
    research_tags: ['participant'],
    label: {
      ja: 'このゲームは何回目のプレイですか？',
      en: 'How many times have you played this game (including this session)?',
    },
    options: [
      { value: '1', label: { ja: '1回目', en: '1st time' } },
      { value: '2', label: { ja: '2回目', en: '2nd time' } },
      { value: '3', label: { ja: '3回目', en: '3rd time' } },
      { value: '4_plus', label: { ja: '4回目以上', en: '4th time or more' } },
    ],
  },
  {
    id: 'prior_climate_adaptation_knowledge',
    type: 'likert5',
    required: true,
    research_tags: ['participant', 'learning'],
    label: {
      ja: 'この体験の前から、「気候変動適応」について知っていましたか？',
      en: 'Before this experience, how familiar were you with climate change adaptation?',
    },
    likertLabels: {
      ja: { low: 'まったく知らなかった', high: 'よく知っていた' },
      en: { low: 'Not at all', high: 'Very familiar' },
    },
  },
  {
    id: 'prior_basin_flood_management_knowledge',
    type: 'likert5',
    required: true,
    research_tags: ['participant', 'learning'],
    label: {
      ja: 'この体験の前から、「流域治水」について知っていましたか？',
      en: 'Before this experience, how familiar were you with river basin flood management?',
    },
    likertLabels: {
      ja: { low: 'まったく知らなかった', high: 'よく知っていた' },
      en: { low: 'Not at all', high: 'Very familiar' },
    },
  },
  {
    id: 'understood_policy_effects',
    type: 'likert5',
    required: true,
    research_tags: ['efficacy', 'learning'],
    label: {
      ja: '施策を適切に実施することで、よい将来が実現できると思いましたか？',
      en: 'Did you feel that choosing and implementing the right measures could lead to a better future?',
    },
    likertLabels: {
      ja: { low: 'まったくそう思わない', high: '強くそう思う' },
      en: { low: 'Strongly disagree', high: 'Strongly agree' },
    },
  },
  {
    id: 'what_learned',
    type: 'multi',
    required: true,
    research_tags: ['learning'],
    label: {
      ja: 'この体験で学んだことは何ですか？（複数選択可）',
      en: 'What did you learn from this experience? (Select all that apply.)',
    },
    options: [
      {
        value: 'climate_impacts',
        label: {
          ja: '気候変動による様々な影響（洪水，農業など）',
          en: 'The wide-ranging impacts of climate change, including floods and effects on agriculture',
        },
      },
      {
        value: 'climate_uncertainty',
        label: {
          ja: '気候変動による将来の不確実性',
          en: 'Uncertainty about the future due to climate change',
        },
      },
      {
        value: 'basin_flood_measures',
        label: {
          ja: '様々な流域治水対策（住宅移転，田んぼダムなど）',
          en: 'Different river basin flood management measures, such as relocation and paddy-field dams',
        },
      },
      {
        value: 'time_to_effect',
        label: {
          ja: '効果がかかるまでの時間への留意（森林保全，など）',
          en: 'The time it can take for measures such as forest conservation to have an effect',
        },
      },
      {
        value: 'multi_goal_balance',
        label: {
          ja: '複数の目標のバランスを取ることの難しさ（治水と農業，生態系など）',
          en: 'The difficulty of balancing goals such as flood control, agriculture, and ecosystem health',
        },
      },
      {
        value: 'budget_decision',
        label: {
          ja: '予算や制約のもとでの意思決定の難しさ',
          en: 'The difficulty of making decisions under budget and other constraints',
        },
      },
    ],
  },
  {
    id: 'priority_indicators',
    type: 'multi',
    required: true,
    research_tags: ['priorities', 'objectives'],
    label: {
      ja: 'どの指標を重要視していましたか？（複数選択可）',
      en: 'Which indicators did you prioritize? (Select all that apply.)',
    },
    options: [
      {
        value: 'flood_score',
        label: {
          ja: '洪水被害スコア（被害を減らすこと）',
          en: 'Flood damage score (reducing damage)',
        },
      },
      {
        value: 'crop_score',
        label: { ja: '農作物生産スコア', en: 'Crop production score' },
      },
      {
        value: 'ecosystem_score',
        label: { ja: '生態系スコア', en: 'Ecosystem score' },
      },
      {
        value: 'unsure',
        label: { ja: '特に決めていない／わからない', en: 'No particular priority / not sure' },
      },
    ],
  },
  {
    id: 'organizational_use_intent',
    type: 'likert5',
    required: false,
    research_tags: ['organizational_use'],
    label: {
      ja: 'このようなゲームやワークショップを、ご自身の組織の意思決定やプロジェクトで活用したいと思いますか？（任意）',
      en: 'Would you like to use a game or workshop like this for decision-making or projects in your organization? (Optional)',
    },
    likertLabels: {
      ja: { low: 'まったく活用したいと思わない', high: 'ぜひ活用したい' },
      en: { low: 'Not at all interested', high: 'Very interested' },
    },
  },
  {
    id: 'organizational_use',
    type: 'text',
    required: false,
    research_tags: ['organizational_use', 'feedback'],
    label: {
      ja: 'ご自身の組織で、どのような場面や使い方が考えられますか？ 活用するうえで足りない点があれば、あわせて教えてください（任意）。',
      en: 'In what situations and how might your organization use it? Please also tell us what, if anything, is missing. (Optional)',
    },
    maxLength: 500,
  },
  {
    id: 'overall_feedback',
    type: 'text',
    required: false,
    research_tags: ['learning', 'feedback'],
    label: {
      ja: 'この体験で学んだことや気づいたこと、ゲームの感想、その他のご意見があれば、自由にお書きください（任意）。',
      en: 'Please share anything you learned or noticed, your impressions of the game, or any other comments. (Optional)',
    },
    maxLength: 500,
  },
]

export function emptySurveyAnswers() {
  const answers = {}
  for (const q of SURVEY_QUESTIONS) {
    if (q.type === 'multi') answers[q.id] = []
    else if (q.type === 'text') answers[q.id] = ''
    else answers[q.id] = null
  }
  return answers
}

export function isSurveyComplete(answers = {}) {
  return SURVEY_QUESTIONS.every(q => {
    if (!q.required) return true
    const v = answers[q.id]
    if (q.type === 'multi') return Array.isArray(v) && v.length > 0
    if (q.type === 'text') return true
    return v !== null && v !== undefined && v !== ''
  })
}

export function buildSurveyPayload(answers) {
  return {
    version: SURVEY_VERSION,
    submitted_at: new Date().toISOString(),
    answers: Object.fromEntries(SURVEY_QUESTIONS
      .filter(({ id }) => Object.hasOwn(answers ?? {}, id))
      .map(({ id }) => [id, answers[id]])),
    research_focus: [
      'participant_age_and_play_count',
      'participant_affiliation',
      'prior_climate_adaptation_knowledge',
      'prior_basin_flood_management_knowledge',
      'understood_policy_effects',
      'what_participants_learned',
      'priority_indicators',
      'organizational_use_intent',
      'organizational_use',
      'open_feedback',
    ],
  }
}
