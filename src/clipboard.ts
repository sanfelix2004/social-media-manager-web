import { useEffect, useState } from 'react'
import type { Video } from './types'

type Listener = () => void

let copied: Video | null = null
const listeners = new Set<Listener>()

function snapshot(video: Video): Video {
  return { ...video, platforms: [...video.platforms] }
}

export function getCopiedVideo(): Video | null {
  return copied
}

export function setCopiedVideo(video: Video | null) {
  copied = video ? snapshot(video) : null
  listeners.forEach((fn) => fn())
}

export function subscribeCopied(fn: Listener) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useCopiedVideo() {
  const [value, setValue] = useState<Video | null>(() => getCopiedVideo())

  useEffect(() => subscribeCopied(() => setValue(getCopiedVideo())), [])

  return {
    copied: value,
    copyVideo: (video: Video) => setCopiedVideo(video),
  }
}

export function pasteShortcutLabel() {
  if (typeof navigator === 'undefined') return 'Ctrl+V'
  return /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘V' : 'Ctrl+V'
}

export function optionDragLabel() {
  if (typeof navigator === 'undefined') return 'Ctrl e trascina'
  return /Mac|iPhone|iPad/.test(navigator.platform) ? '⌥ e trascina' : 'Ctrl e trascina'
}
