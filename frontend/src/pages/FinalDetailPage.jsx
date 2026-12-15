import React from 'react'
import DetailPanel from '../components/DetailPanel/DetailPanel.jsx'
import { emit } from '../logging/operationLog.js'
import s from './FinalDetailPage.module.css'
import ResultTabs from '../components/ResultTabs/ResultTabs.jsx'
import { useTranslation } from '../contexts/LanguageContext.jsx'

export default function FinalDetailPage({ sim, onSelectResultPage, onOpenSurvey }) {
  const { lang } = useTranslation()
  const {
    history = [],
    policyHistory = [],
    sensitivityHistories = {},
    currentValues,
    cycle,
    year,
    llmCommentary,
    llmLoading,
    residentCouncil,
    residentCouncilLoading,
    residentCouncilError,
    residentInterviews = {},
    residentInterviewLoading = {},
    rcpValue,
  } = sim.gameState

  return (
    <div className={s.page}>
      <ResultTabs active="final_detail" onSelect={onSelectResultPage} onOpenSurvey={onOpenSurvey} />
      <header className={s.header}>
        <div>
          <span className={s.eyebrow}>2026–2100</span>
          <h1>{lang === 'ja' ? '最終結果の詳細' : 'Final Result Details'}</h1>
          <p>{lang === 'ja' ? '75年間の推移・選択肢比較と、最後の25年間に対する住民からの要望を確認できます。' : 'Review 75 years of trends, choice comparisons, and resident requests after the final 25-year period.'}</p>
        </div>
      </header>
      <main className={s.detailArea}>
        <DetailPanel
          history={history}
          policyHistory={policyHistory}
          sensitivityHistories={sensitivityHistories}
          currentValues={currentValues}
          cycle={cycle}
          year={year}
          llmCommentary={llmCommentary}
          llmLoading={llmLoading}
          residentCouncil={residentCouncil}
          residentCouncilLoading={residentCouncilLoading}
          residentCouncilError={residentCouncilError}
          residentInterviews={residentInterviews}
          residentInterviewLoading={residentInterviewLoading}
          onRequestResidentInterview={sim.requestResidentInterview}
          rcpValue={rcpValue}
          onSelectIndicator={(key) => emit('final_detail_indicator_select', { indicator_key: key })}
        />
      </main>
    </div>
  )
}
