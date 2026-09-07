import type { AppState } from './types'

export function emptyState(): AppState {
  return {
    companies: [],
    videos: [],
    inbox: [],
    tasks: [],
    assets: [],
    templates: [],
    ideas: [],
  }
}
