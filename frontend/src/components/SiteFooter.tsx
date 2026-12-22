import { useEffect, useRef, useState, type ReactNode } from 'react'
import { lang, type Lang } from '../i18n'

// Pied de page commun à mes sites (même fichier dans CarteVoeux et CalendarGenerator) : suggestion, café, autres sites.
// Les suggestions passent par l'API de MetalCorner, qui autorise ce domaine en CORS (SuggestionOrigins dans son template.yaml).

export type SiteId = 'metalcorner' | 'cartesvoeux' | 'calendrier' | 'toporflop' | 'crowded'

const SUGGESTION_URL = 'https://metal-corner.com/api/suggestions'
const BUY_ME_A_COFFEE_URL = 'https://buymeacoffee.com/quentingarlan'
const MAX_MESSAGE = 2000

const SITES: { id: SiteId; name: Record<Lang, string>; url: Record<Lang, string> }[] = [
  {
    id: 'metalcorner',
    name: { fr: 'Metal Corner', en: 'Metal Corner' },
    url: { fr: 'https://metal-corner.com/fr/', en: 'https://metal-corner.com/en/' },
  },
  {
    id: 'cartesvoeux',
    name: { fr: 'Cartes de vœux débiles', en: 'Silly greeting cards' },
    url: { fr: 'https://cartesvoeuxdebiles.com/', en: 'https://cartesvoeuxdebiles.com/en/' },
  },
  {
    id: 'calendrier',
    name: { fr: 'Générateur de calendrier', en: 'Photo calendar maker' },
    url: { fr: 'https://generateurcalendrier.sitedemalade.com/', en: 'https://generateurcalendrier.sitedemalade.com/en/' },
  },
  {
    id: 'toporflop',
    name: { fr: 'TopOrFlop', en: 'TopOrFlop' },
    url: { fr: 'https://toporflops.com/', en: 'https://toporflops.com/?lang=en' },
  },
  {
    id: 'crowded',
    name: { fr: 'Crowded', en: 'Crowded' },
    url: { fr: 'https://isitcrowded.sitedemalade.com/', en: 'https://isitcrowded.sitedemalade.com/' },
  },
]

const messages = {
  fr: {
    suggestion: 'Une suggestion ?',
    coffee: '☕ Offrez-moi un café',
    otherSites: 'Mes autres sites :',
    suggestionMessage: 'Votre idée, un bug, un mot gentil…',
    nameOptional: 'Nom (facultatif)',
    emailOptional: 'Mail (facultatif, pour une réponse)',
    send: 'Envoyer',
    sending: 'Envoi…',
    thanks: 'Merci ! Le message est bien parti.',
    sendFailed: "L'envoi a échoué, réessayez dans un instant.",
    close: 'Fermer',
  },
  en: {
    suggestion: 'Got a suggestion?',
    coffee: '☕ Buy me a coffee',
    otherSites: 'My other sites:',
    suggestionMessage: 'Your idea, a bug, a kind word…',
    nameOptional: 'Name (optional)',
    emailOptional: 'Email (optional, to get an answer)',
    send: 'Send',
    sending: 'Sending…',
    thanks: 'Thanks! Your message is on its way.',
    sendFailed: 'Sending failed, please try again in a moment.',
    close: 'Close',
  },
}[lang]

type Status = 'idle' | 'sending' | 'sent' | 'error'

export function SiteFooter({ site, onCoffeeClick, children }: { site: SiteId; onCoffeeClick?: () => void; children?: ReactNode }) {
  const [suggesting, setSuggesting] = useState(false)

  return (
    <footer className="site-footer">
      {children}
      <ul className="site-footer__links">
        <li>
          <button type="button" className="site-footer__link" onClick={() => setSuggesting(true)}>
            {messages.suggestion}
          </button>
        </li>
        <li>
          <a className="site-footer__link" href={BUY_ME_A_COFFEE_URL} target="_blank" rel="noopener noreferrer" onClick={onCoffeeClick}>
            {messages.coffee}
          </a>
        </li>
      </ul>
      <ul className="site-footer__links">
        <li className="site-footer__label">{messages.otherSites}</li>
        {SITES.filter((s) => s.id !== site).map((s) => (
          <li key={s.id}>
            <a className="site-footer__link" href={s.url[lang]}>
              {s.name[lang]}
            </a>
          </li>
        ))}
      </ul>
      <SuggestionDialog site={site} open={suggesting} onClose={() => setSuggesting(false)} />
    </footer>
  )
}

function SuggestionDialog({ site, open, onClose }: { site: SiteId; open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [website, setWebsite] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (open && !el.open) {
      setStatus('idle')
      setError(null)
      el.showModal()
    } else if (!open && el.open) {
      el.close()
    }
  }, [open])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('sending')
    setError(null)
    try {
      const response = await fetch(SUGGESTION_URL, {
        method: 'POST',
        // text/plain garde la requête « simple » : pas de pré-vérification OPTIONS, que l'API ne traite pas.
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ message, name: name || undefined, email: email || undefined, website: website || undefined, site }),
      })
      if (response.ok) {
        setStatus('sent')
        setMessage('')
        return
      }
      const body = await response.json().catch(() => null)
      setStatus('error')
      // L'API répond en français : on ne relaie son message que dans cette langue.
      setError(response.status === 400 && lang === 'fr' && body?.error ? body.error : messages.sendFailed)
    } catch {
      setStatus('error')
      setError(messages.sendFailed)
    }
  }

  return (
    <dialog
      ref={dialog}
      className="suggestion-dialog"
      aria-labelledby="suggestion-title"
      onClose={onClose}
      // Clic sur le fond (hors du contenu) : fermeture.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="suggestion-dialog__body">
        <div className="suggestion-dialog__head">
          <h2 id="suggestion-title">{messages.suggestion}</h2>
          <button type="button" className="suggestion-dialog__close" aria-label={messages.close} onClick={onClose}>
            ×
          </button>
        </div>

        {status === 'sent' ? (
          <div className="suggestion-dialog__form">
            <p>{messages.thanks}</p>
            <button type="button" className="primary" onClick={onClose}>
              {messages.close}
            </button>
          </div>
        ) : (
          <form className="suggestion-dialog__form" onSubmit={(e) => void submit(e)}>
            <label className="field">
              <span>{messages.suggestionMessage}</span>
              <textarea required autoFocus rows={5} maxLength={MAX_MESSAGE} value={message} onChange={(e) => setMessage(e.target.value)} />
            </label>
            <label className="field">
              <span>{messages.nameOptional}</span>
              <input maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="field">
              <span>{messages.emailOptional}</span>
              <input type="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            {/* Piège à bots : invisible et ignoré par les humains. */}
            <input
              className="suggestion-dialog__trap"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="primary" disabled={status === 'sending' || !message.trim()}>
              {status === 'sending' ? messages.sending : messages.send}
            </button>
          </form>
        )}
      </div>
    </dialog>
  )
}
