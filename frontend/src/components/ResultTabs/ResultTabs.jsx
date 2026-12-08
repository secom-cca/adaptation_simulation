import React from 'react'
import { useTranslation } from '../../contexts/LanguageContext.jsx'
import { emit } from '../../logging/operationLog.js'
import s from './ResultTabs.module.css'

const TABS = [
  ['ending', 'results.tabs.summary'],
  ['final_detail', 'results.tabs.detail'],
  ['scenario_exploration', 'results.tabs.explore'],
  ['comparison', 'results.tabs.compare'],
]

export default function ResultTabs({ active, onSelect, onOpenSurvey }) {
  const { t, lang, toggle } = useTranslation()

  return (
    <nav className={s.bar} aria-label={t('results.tabs.label')}>
      <div className={s.tabs} role="tablist">
        {TABS.map(([phase, label]) => (
          <button
            key={phase}
            type="button"
            role="tab"
            aria-selected={active === phase}
            className={`${s.tab} ${active === phase ? s.active : ''}`}
            onClick={() => onSelect?.(phase)}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <button
        type="button"
        className={s.lang}
        onClick={() => {
          const from = lang
          toggle()
          emit('language_toggle', { from, to: from === 'ja' ? 'en' : 'ja' })
        }}
      >
        {lang === 'ja' ? 'EN' : '日本語'}
      </button>
      {onOpenSurvey && <button type="button" className={s.finish} onClick={onOpenSurvey}>{t('ending.survey.short')}</button>}
    </nav>
  )
}
