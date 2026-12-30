import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type Tone = 'info' | 'error'
type Show = (message: string, tone?: Tone) => void

const ToastContext = createContext<Show>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; tone: Tone } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const timer = useRef(0)

  const show = useCallback<Show>((message, tone = 'info') => {
    window.clearTimeout(timer.current)
    setToast({ message, tone })
    // Riaprirlo lo porta sopra alle finestre <dialog>, che stanno nel "top layer".
    box.current?.hidePopover()
    box.current?.showPopover()
    timer.current = window.setTimeout(() => box.current?.hidePopover(), tone === 'error' ? 7000 : 3500)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div ref={box} popover="manual" className={`toast ${toast?.tone === 'error' ? 'toast-error' : ''}`} role="status" aria-live="polite">
        {toast?.message}
      </div>
    </ToastContext.Provider>
  )
}
