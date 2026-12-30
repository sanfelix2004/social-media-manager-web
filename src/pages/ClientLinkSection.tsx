import { useState } from 'react'
import { ShareLink } from '../components/InviteDialog'
import { Button } from '../components/ui'
import { useCompany, useData } from '../data'
import { clientLink } from '../session'
import { useToast } from '../toast'

/** Il link che apre il calendario al cliente senza account. */
export function ClientLinkSection() {
  const { company } = useCompany()
  const { clientLinks, newClientLink, removeClientLink } = useData()
  const toast = useToast()
  const [asking, setAsking] = useState<'change' | 'remove' | null>(null)
  const [busy, setBusy] = useState(false)
  const link = clientLinks.find((l) => l.workspace_id === company.id)

  async function run(action: 'create' | 'change' | 'remove') {
    setBusy(true)
    const ok = await (action === 'remove' ? removeClientLink(company.id) : newClientLink(company.id))
    setBusy(false)
    setAsking(null)
    if (ok) toast({ create: 'Link creato', change: 'Link cambiato: manda quello nuovo', remove: 'Link disattivato' }[action])
  }

  return (
    <section className="mb-10 max-w-2xl">
      <h2 className="mb-1 text-lg">Link per il cliente</h2>
      <p className="mb-4 text-soft">Apre subito il calendario di {company.name}, senza account né password. Il cliente guarda, commenta e approva; non modifica i contenuti e non vede compensi o altre aziende.</p>
      {link ? (
        <div className="space-y-4">
          <ShareLink link={clientLink(link.token)} subject={`Il calendario social di ${company.name}`} intro={`Ecco il calendario social di ${company.name}. Si apre da qui, senza password:`} />
          <p className="text-sm text-soft">Chiunque abbia questo link può entrare. Se finisce in mani sbagliate, cambialo.</p>
          {asking ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="w-full">{asking === 'change' ? 'Il link di adesso smette di funzionare e ne nasce uno nuovo da mandare al cliente.' : 'Il cliente non potrà più aprire il calendario da questo link.'}</p>
              <Button look="alarm" disabled={busy} onClick={() => void run(asking)}>{asking === 'change' ? 'Cambia link' : 'Disattiva link'}</Button>
              <Button autoFocus onClick={() => setAsking(null)}>Annulla</Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <a className="btn btn-plain" href={clientLink(link.token)} target="_blank" rel="noopener noreferrer">Guarda cosa vede</a>
              <Button look="quiet" onClick={() => setAsking('change')}>Cambia link</Button>
              <Button look="quiet" onClick={() => setAsking('remove')}>Disattiva link</Button>
            </div>
          )}
        </div>
      ) : <Button look="main" disabled={busy} onClick={() => void run('create')}>Crea link per il cliente</Button>}
    </section>
  )
}
