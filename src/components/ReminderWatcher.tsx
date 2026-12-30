import { useEffect, useRef } from 'react'
import { claimAndSend, dueForReminder } from '../reminders'
import { useWorkspace } from '../workspace'

const RETRY_MS = 15 * 60_000

export function ReminderWatcher() {
  const { contents, workspace, reload } = useWorkspace()
  const latest = useRef({ contents, workspace })
  const retryAt = useRef(new Map<string, number>())

  useEffect(() => {
    latest.current = { contents, workspace }
  })

  useEffect(() => {
    let running = false
    async function tick() {
      const { contents, workspace } = latest.current
      if (running || !workspace.reminder_email) return
      running = true
      for (const content of contents.filter((c) => dueForReminder(c))) {
        if ((retryAt.current.get(content.id) ?? 0) > Date.now()) continue
        retryAt.current.set(content.id, Date.now() + RETRY_MS)
        try {
          await claimAndSend(content, workspace.reminder_email, workspace.name)
          await reload()
        } catch (error) {
          console.warn('Promemoria non inviato, riprovo tra 15 minuti', error)
        }
      }
      running = false
    }
    const first = window.setTimeout(() => void tick(), 3000)
    const id = window.setInterval(() => void tick(), 60_000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [reload])

  return null
}
