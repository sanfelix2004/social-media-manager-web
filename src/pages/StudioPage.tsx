import { useMemo, useState } from 'react'
import { captionLimits, FORMAT_META, uid } from '../lib'
import { useStore } from '../store'
import type { Format, Platform } from '../types'
import { Chip, Empty, FieldLabel, GhostButton, PrimaryButton, Select, TextArea, TextInput } from '../components/ui'

export function StudioPage() {
  const { companies, templates, ideas, addTemplate, addIdea, deleteIdea } = useStore()
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? '')
  const [caption, setCaption] = useState('')
  const [platform, setPlatform] = useState<Platform>('instagram')
  const [hook, setHook] = useState('')
  const [angle, setAngle] = useState('')
  const [format, setFormat] = useState<Format>('reel')
  const [tplTitle, setTplTitle] = useState('')
  const [tplBody, setTplBody] = useState('')

  const company = companies.find((c) => c.id === companyId)
  const limit = captionLimits(platform)
  const remaining = limit - caption.length
  const companyIdeas = ideas.filter((i) => i.companyId === companyId)
  const companyTpl = templates.filter((t) => t.companyId === companyId)

  const hooks = useMemo(
    () => [
      'Fermati: stai sbagliando questa cosa da mesi.',
      'Nessuno te lo dice in negozio.',
      'Il dietro le quinte che i clienti non vedono.',
      'Tre minuti. Una scelta. Un risultato.',
      'Se lo fai così, sprechi soldi.',
    ],
    [],
  )

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mute">Scrittura</p>
      <h1 className="font-display text-4xl">Studio copy</h1>
      <p className="mt-1 max-w-2xl text-sm text-mute">
        Caption, ganci e template per ogni brand. Conta i caratteri sulla piattaforma giusta.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {companies.map((c) => (
          <Chip key={c.id} color={c.color} active={companyId === c.id} onClick={() => setCompanyId(c.id)}>
            {c.name}
          </Chip>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-rule bg-paper-2 p-5">
          <h2 className="font-display text-2xl">Editor caption</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Piattaforma</FieldLabel>
              <Select value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="linkedin">LinkedIn</option>
                <option value="x">X</option>
                <option value="facebook">Facebook</option>
                <option value="youtube">YouTube</option>
              </Select>
            </div>
            <div className="flex items-end">
              <p className={`text-sm font-semibold ${remaining < 0 ? 'text-red-700' : 'text-mute'}`}>
                {caption.length}/{limit}
              </p>
            </div>
          </div>
          <TextArea
            className="mt-3"
            rows={8}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Scrivi qui la caption…"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {company?.hashtags.map((h) => (
              <GhostButton key={h} type="button" onClick={() => setCaption((c) => `${c} ${h}`.trim())}>
                {h}
              </GhostButton>
            ))}
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-mute">Ganci pronti</p>
          <div className="mt-2 space-y-1">
            {hooks.map((h) => (
              <button
                key={h}
                type="button"
                className="block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-white"
                onClick={() => setCaption((c) => `${h}\n\n${c}`)}
              >
                {h}
              </button>
            ))}
          </div>
        </section>

        <div className="space-y-5">
          <section className="rounded-2xl border border-rule bg-paper-2 p-5">
            <h2 className="font-display text-2xl">Banca idee</h2>
            <div className="mt-3 grid gap-2">
              <TextInput placeholder="Hook" value={hook} onChange={(e) => setHook(e.target.value)} />
              <TextInput placeholder="Angolo / formato mentale" value={angle} onChange={(e) => setAngle(e.target.value)} />
              <Select value={format} onChange={(e) => setFormat(e.target.value as Format)}>
                {Object.entries(FORMAT_META).map(([k, lab]) => (
                  <option key={k} value={k}>
                    {lab}
                  </option>
                ))}
              </Select>
              <PrimaryButton
                type="button"
                disabled={!hook.trim()}
                onClick={() => {
                  addIdea({ id: uid(), companyId, hook, angle, format })
                  setHook('')
                  setAngle('')
                }}
              >
                Salva idea
              </PrimaryButton>
            </div>
            <ul className="mt-4 space-y-2">
              {companyIdeas.length === 0 ? <Empty title="Nessuna idea" hint="Aggiungi un gancio per questo brand." /> : null}
              {companyIdeas.map((idea) => (
                <li key={idea.id} className="rounded-xl bg-white p-3">
                  <p className="font-semibold">{idea.hook}</p>
                  <p className="text-xs text-mute">
                    {idea.angle} · {FORMAT_META[idea.format]}
                  </p>
                  <button type="button" className="mt-1 text-xs font-semibold text-red-700" onClick={() => deleteIdea(idea.id)}>
                    Elimina
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-rule bg-paper-2 p-5">
            <h2 className="font-display text-2xl">Template caption</h2>
            <div className="mt-3 space-y-2">
              <TextInput placeholder="Nome template" value={tplTitle} onChange={(e) => setTplTitle(e.target.value)} />
              <TextArea rows={3} placeholder="Corpo con {variabili}" value={tplBody} onChange={(e) => setTplBody(e.target.value)} />
              <GhostButton
                type="button"
                disabled={!tplTitle.trim()}
                onClick={() => {
                  addTemplate({
                    id: uid(),
                    companyId,
                    title: tplTitle,
                    body: tplBody,
                    hashtags: company?.hashtags ?? [],
                  })
                  setTplTitle('')
                  setTplBody('')
                }}
              >
                Aggiungi template
              </GhostButton>
            </div>
            <ul className="mt-3 space-y-2">
              {companyTpl.map((t) => (
                <li key={t.id} className="rounded-xl bg-white p-3">
                  <p className="text-sm font-semibold">{t.title}</p>
                  <p className="whitespace-pre-wrap text-xs text-mute">{t.body}</p>
                  <button
                    type="button"
                    className="mt-1 text-xs font-semibold text-ember"
                    onClick={() => setCaption(t.body)}
                  >
                    Usa nell’editor
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
