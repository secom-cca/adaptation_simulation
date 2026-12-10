import React, { useEffect, useState } from 'react'
import { useTranslation } from '../contexts/LanguageContext.jsx'
import { getResearchEthics } from '../data/researchEthics.js'
import { CLIMATE_SCENARIOS, climateScenarioLabel } from '../data/climateScenarios.js'
import {
  beginEntryLogging,
  emit,
  setLogContext,
} from '../logging/operationLog.js'
import s from './EntryPage.module.css'

const START_SCENARIOS = [...CLIMATE_SCENARIOS, 'composite']

function pickRandomRcp() {
  return START_SCENARIOS[Math.floor(Math.random() * START_SCENARIOS.length)]
}

export default function EntryPage({ onStart, onEthicsEvent }) {
  const { t, lang, toggle } = useTranslation()
  const ethics = getResearchEthics(lang)
  const [userName, setUserName] = useState('')
  const [teamName, setTeamName] = useState('')
  const [mode, setMode] = useState('team')
  const [rcpValue, setRcpValue] = useState(pickRandomRcp)
  const [ethicsConsent, setEthicsConsent] = useState(false)
  const [ethicsConsentAt, setEthicsConsentAt] = useState(null)
  const [detailOpen, setDetailOpen] = useState(false)

  useEffect(() => {
    beginEntryLogging()
    setLogContext({ phase: 'entry', cycle: null, year: null, gameView: null })
    emit('rcp_assigned', { rcp: rcpValue }, { source: 'system' })
    // 初期割り当てだけ記録する。ボタン操作の rcp_change とは分ける。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const canStart = userName.trim().length > 0 && ethicsConsent

  const modes = [
    { value: 'upstream',   nameKey: 'entry.upstream.name', descKey: 'entry.upstream.desc' },
    { value: 'downstream', nameKey: 'entry.downstream.name', descKey: 'entry.downstream.desc' },
    { value: 'team',       nameKey: 'entry.team.name', descKey: 'entry.team.desc' },
  ]
  const scenarios = START_SCENARIOS.map(value => value === 'composite'
    ? { value, label: t('entry.climate.composite'), desc: t('entry.climate.composite.desc') }
    : { value, label: climateScenarioLabel(value), desc: t(`rcp.${value.toFixed(1)}.desc`) })

  function handleConsentChange(checked) {
    setEthicsConsent(checked)
    if (checked) {
      const at = new Date().toISOString()
      setEthicsConsentAt(at)
      emit('ethics_consent_checked', { label_key: 'entry.ethics.consent' })
      onEthicsEvent?.('ethics_consent_checked')
    } else {
      setEthicsConsentAt(null)
      emit('ethics_consent_unchecked', { label_key: 'entry.ethics.consent' })
      onEthicsEvent?.('ethics_consent_unchecked')
    }
  }

  function openDetail() {
    setDetailOpen(true)
    emit('ethics_detail_opened', {})
  }

  function closeDetail(via) {
    setDetailOpen(false)
    emit('ethics_detail_closed', { via })
  }

  function handleRcpSelect(next) {
    if (next === rcpValue) return
    emit('rcp_change', { from: rcpValue, to: next })
    setRcpValue(next)
  }

  function handleStart() {
    if (!canStart) return
    onStart({
      userName: userName.trim(),
      teamName: teamName.trim(),
      mode,
      rcpValue,
      ethicsConsent: true,
      ethicsConsentAt: ethicsConsentAt || new Date().toISOString(),
    })
  }

  return (
    <div className={s.page}>
      <div className={s.card}>
        <div className={s.titleRow}>
          <h1 className={s.title}>River Basin<br />Adaptation Game</h1>
          <button
            className={s.langBtn}
            onClick={() => {
              const from = lang
              toggle()
              emit('language_toggle', { from, to: from === 'ja' ? 'en' : 'ja' })
            }}
          >
            {lang === 'ja' ? 'EN' : '日本語'}
          </button>
        </div>
        <p className={s.subtitle}>{t('entry.subtitle')}</p>

        <div className={s.fields}>
          <label className={s.label}>
            {t('entry.username')}
            <input
              className={s.input}
              value={userName}
              onChange={e => setUserName(e.target.value)}
              placeholder={t('entry.username.ph')}
              maxLength={20}
            />
          </label>

          <label className={s.label}>
            {t('entry.team')}
            <input
              className={s.input}
              value={teamName}
              onChange={e => setTeamName(e.target.value)}
              placeholder={t('entry.team.ph')}
              maxLength={30}
            />
          </label>

          <fieldset className={s.fieldset}>
            <legend className={s.legend}>{t('entry.mode.label')}</legend>
            <div className={s.modeRow}>
              {modes.map(m => (
                <button
                  key={m.value}
                  className={`${s.modeBtn} ${mode === m.value ? s.selected : ''}`}
                  onClick={() => setMode(m.value)}
                  type="button"
                >
                  <span className={s.modeName}>{t(m.nameKey)}</span>
                  <span className={s.modeDesc}>{t(m.descKey)}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className={s.fieldset}>
            <legend className={s.legend}>{t('entry.rcp.label')}</legend>
            <div className={s.rcpRow}>
              {scenarios.map(item => (
                <button key={item.value} type="button" className={`${s.rcpBtn} ${rcpValue === item.value ? s.selected : ''}`} onClick={() => handleRcpSelect(item.value)}>
                  <span className={s.rcpLabel}>{item.label}</span>
                  <span className={s.rcpDesc}>{item.desc}</span>
                </button>
              ))}
            </div>
          </fieldset>

        </div>

        <div className={s.ethicsRow}>
          <label className={s.ethicsLabel}>
            <input
              type="checkbox"
              className={s.ethicsCheckbox}
              checked={ethicsConsent}
              onChange={e => handleConsentChange(e.target.checked)}
            />
            <span>{ethics.consentLabel}</span>
          </label>
          <button type="button" className={s.ethicsDetailBtn} onClick={openDetail}>
            {ethics.detailLink}
          </button>
        </div>

        <div className={s.actions}>
          <button
            className={s.startBtn}
            onClick={handleStart}
            disabled={!canStart}
          >
            {t('entry.start')}
          </button>
          <a
            className={s.projectLink}
            href="https://secom-cca.github.io/"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('entry.projectSite')} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>

      {detailOpen && (
        <div
          className={s.modalOverlay}
          onClick={() => closeDetail('overlay')}
          role="presentation"
        >
          <div
            className={s.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ethics-modal-title"
            onClick={e => e.stopPropagation()}
          >
            <h2 id="ethics-modal-title" className={s.modalTitle}>
              {ethics.modalTitle}
            </h2>
            <div className={s.modalBody}>
              {ethics.sections.map(section => (
                <section key={section.heading} className={s.modalSection}>
                  <h3>{section.heading}</h3>
                  <p>{section.body}</p>
                </section>
              ))}
            </div>
            <button
              type="button"
              className={s.modalClose}
              onClick={() => closeDetail('close_button')}
            >
              {ethics.close}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
