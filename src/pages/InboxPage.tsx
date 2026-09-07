import { format, parseISO } from 'date-fns'
import { it } from 'date-fns/locale'
import { useState } from 'react'
import { PLATFORM_META, uid } from '../lib'
import { useStore } from '../store'
import type { Platform, Sentiment } from '../types'
import { Chip, CompanyMark, GhostButton, PrimaryButton, Select, TextArea, TextInput } from '../components/ui'

const SENTIMENT: Record<Sentiment, { label: string; className: string }> = {
  positive: { label: 'Positivo', className: 'bg-emerald-100 text-emerald-800' },
  neutral: { label: 'Neutro', className: 'bg-stone-200 text-stone-700' },
  negative: { label: 'Critico', className: 'bg-red-100 text-red-800' },
  question: { label: 'Domanda', className: 'bg-sky-100 text-sky-800' },
}

const PLATFORMS: Platform[] = ['instagram', 'tiktok', 'youtube', 'facebook', 'linkedin', 'x']

export function InboxPage() {
  const { inbox, companies, replyInbox, addInbox } = useStore()
  const [filter, setFilter] = useState<'open' | 'all'>('open')
  const [active, setActive] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [author, setAuthor] = useState('')
  const [text, setText] = useState('')
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? '')
  const [platform, setPlatform] = useState<Platform>('instagram')
  const [sentiment, setSentiment] = useState<Sentiment>('question')

  const items = inbox
    .filter((i) => (filter === 'open' ? !i.replied : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const current = inbox.find((i) => i.id === (active ?? items[0]?.id))

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="border-b border-rule px-6 py-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Community</p>
        <h1 className="font-display text-4xl">Inbox</h1>
        <p className="mt-1 text-sm text-mute">Registra commenti e domande da tutti i profili, in un posto solo.</p>
      </header>
      <div className="flex flex-wrap items-end gap-2 border-b border-rule px-6 py-3">
        <Chip active={filter === 'open'} onClick={() => setFilter('open')}>
          Da rispondere
        </Chip>
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
          Tutto
        </Chip>
        <div className="ml-auto flex flex-wrap items-end gap-2">
          <TextInput className="max-w-[140px]" placeholder="@autore" value={author} onChange={(e) => setAuthor(e.target.value)} />
          <TextInput className="max-w-[220px]" placeholder="Testo del commento" value={text} onChange={(e) => setText(e.target.value)} />
          <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)} disabled={companies.length === 0}>
            {companies.length === 0 ? <option value="">Azienda</option> : null}
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {PLATFORM_META[p].label}
              </option>
            ))}
          </Select>
          <Select value={sentiment} onChange={(e) => setSentiment(e.target.value as Sentiment)}>
            <option value="question">Domanda</option>
            <option value="positive">Positivo</option>
            <option value="neutral">Neutro</option>
            <option value="negative">Critico</option>
          </Select>
          <PrimaryButton
            type="button"
            disabled={!author.trim() || !text.trim() || !companyId}
            onClick={() => {
              addInbox({
                id: uid(),
                companyId,
                platform,
                author,
                text,
                createdAt: new Date().toISOString(),
                replied: false,
                sentiment,
              })
              setAuthor('')
              setText('')
            }}
          >
            Registra
          </PrimaryButton>
        </div>
      </div>
      <div className="grid min-h-0 flex-1 md:grid-cols-[360px_1fr]">
        <aside className="overflow-y-auto border-r border-rule">
          {items.length === 0 ? (
            <p className="px-4 py-8 text-sm text-mute">Nessun commento. Registrane uno qui sopra.</p>
          ) : null}
          {items.map((item) => {
            const c = companies.find((x) => x.id === item.companyId)
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActive(item.id)
                  setDraft('')
                }}
                className={`flex w-full gap-3 border-b border-rule px-4 py-3 text-left ${
                  current?.id === item.id ? 'bg-paper-2' : 'hover:bg-paper-2/60'
                }`}
              >
                {c ? <CompanyMark company={c} size={32} /> : null}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{item.author}</span>
                    {!item.replied ? <span className="h-2 w-2 rounded-full bg-ember" /> : null}
                  </span>
                  <span className="block truncate text-xs text-mute">{item.text}</span>
                </span>
              </button>
            )
          })}
        </aside>
        <section className="overflow-y-auto p-6">
          {current ? (
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-xs text-mute">
                <span>{PLATFORM_META[current.platform].label}</span>
                <span>·</span>
                <span>{format(parseISO(current.createdAt), 'd MMM, HH:mm', { locale: it })}</span>
                <span className={`rounded-full px-2 py-0.5 font-semibold ${SENTIMENT[current.sentiment].className}`}>
                  {SENTIMENT[current.sentiment].label}
                </span>
              </div>
              <p className="mt-2 font-semibold">{current.author}</p>
              <p className="mt-3 rounded-2xl bg-paper-2 p-4 text-[15px] leading-relaxed">{current.text}</p>
              {current.replied ? (
                <div className="mt-4 rounded-2xl border border-rule p-4">
                  <p className="text-[11px] uppercase tracking-widest text-mute">Risposta inviata</p>
                  <p className="mt-1">{current.reply}</p>
                </div>
              ) : (
                <div className="mt-5 space-y-2">
                  <TextArea rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Scrivi come il brand, non come un bot." />
                  <div className="flex gap-2">
                    <PrimaryButton
                      type="button"
                      disabled={!draft.trim()}
                      onClick={() => {
                        replyInbox(current.id, draft.trim())
                        setDraft('')
                      }}
                    >
                      Salva risposta
                    </PrimaryButton>
                    <GhostButton
                      type="button"
                      onClick={() =>
                        setDraft(
                          current.sentiment === 'question'
                            ? 'Grazie della domanda! Ti rispondo nel dettaglio: '
                            : 'Grazie, ci fa piacere. ',
                        )
                      }
                    >
                      Bozza veloce
                    </GhostButton>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-mute">Inbox vuota.</p>
          )}
        </section>
      </div>
    </div>
  )
}
