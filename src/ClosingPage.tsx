import type { Language } from '../shared/story'
import { ActionButton } from './ActionButton'
import { copy } from './copy'
import './closing.css'

export function ClosingPage({ language, onBack, onRestart }: {
  language: Language
  onBack: () => void
  onRestart: () => void
}) {
  const { brand, again, closing } = copy[language]
  return (
    <section className="closing-page" aria-labelledby="closing-title">
      <div className="closing-copy">
        <header className="closing-intro">
          <span className="closing-line" aria-hidden="true" />
          <h1 id="closing-title" className="closing-title">{closing.title}</h1>
          <p>{closing.farewell}</p>
        </header>
        <dl className="closing-credits">
          <div>
            <dt>{closing.creator}</dt>
            <dd>{closing.creatorNote}</dd>
          </div>
          <div>
            <dt>{closing.collaborator}</dt>
            <dd>{closing.collaboratorNote}</dd>
          </div>
          <div>
            <dt>{brand}</dt>
            <dd>{closing.gameNote}</dd>
          </div>
        </dl>
        <div className="closing-actions">
          <ActionButton onClick={onRestart}>{again}</ActionButton>
          <button className="closing-back" type="button" onClick={onBack}>{closing.back}</button>
        </div>
      </div>
    </section>
  )
}
