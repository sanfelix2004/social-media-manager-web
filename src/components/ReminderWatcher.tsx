import { useEffect, useRef } from 'react'
import { useAuth } from '../auth'
import { dueForReminder, sendReminderEmail } from '../reminders'
import { useStore } from '../store'

export function ReminderWatcher() {
  const { company } = useAuth()
  const { videos, updateVideo } = useStore()
  const sending = useRef(new Set<string>())

  useEffect(() => {
    if (!company) return

    async function tick() {
      if (!company) return
      for (const video of videos) {
        if (!dueForReminder(video) || sending.current.has(video.id)) continue
        sending.current.add(video.id)
        try {
          await sendReminderEmail(video, company)
          updateVideo(video.id, { reminderSent: true })
        } catch {
          sending.current.delete(video.id)
        }
      }
    }

    void tick()
    const id = window.setInterval(() => void tick(), 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [company, videos, updateVideo])

  return null
}
