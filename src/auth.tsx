import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { COMPANY_COLORS, initialsFrom, uid } from './lib'
import { migrateStorage, wipeRegiaStorage } from './persist'
import type { Company } from './types'

const COMPANIES_KEY = 'regia-companies'
const SESSION_KEY = 'regia-session'

export type SessionCompany = Company

type StoredCompany = Company & { passwordHash: string }

type AuthCtx = {
  company: SessionCompany | null
  companies: SessionCompany[]
  createCompany: (name: string, password: string, color?: string) => Promise<void>
  signIn: (companyId: string, password: string) => Promise<void>
  signOut: () => void
  resetAll: () => void
}

const AuthContext = createContext<AuthCtx | null>(null)

migrateStorage()

function strip(account: StoredCompany): SessionCompany {
  return { id: account.id, name: account.name, color: account.color, initials: account.initials }
}

function readStored(): StoredCompany[] {
  try {
    const raw = localStorage.getItem(COMPANIES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as StoredCompany[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeStored(accounts: StoredCompany[]) {
  localStorage.setItem(COMPANIES_KEY, JSON.stringify(accounts))
}

function publicList(accounts: StoredCompany[]): SessionCompany[] {
  return accounts.map(strip)
}

function readSession(accounts: StoredCompany[]): SessionCompany | null {
  const id = localStorage.getItem(SESSION_KEY)
  if (!id) return null
  const found = accounts.find((a) => a.id === id)
  return found ? strip(found) : null
}

async function hashPassword(companyId: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`${companyId}:${password}`)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<StoredCompany[]>(() => readStored())
  const [company, setCompany] = useState<SessionCompany | null>(() => readSession(readStored()))

  const value = useMemo<AuthCtx>(() => {
    return {
      company,
      companies: publicList(stored),
      createCompany: async (name, password, color) => {
        const trimmed = name.trim()
        if (!trimmed) throw new Error('Inserisci il nome dell’azienda')
        if (!password.trim()) throw new Error('Inserisci la password')
        const id = uid()
        const account: StoredCompany = {
          id,
          name: trimmed,
          color: color || COMPANY_COLORS[0],
          initials: initialsFrom(trimmed),
          passwordHash: await hashPassword(id, password),
        }
        const next = [...stored, account]
        writeStored(next)
        setStored(next)
        localStorage.setItem(SESSION_KEY, id)
        setCompany(strip(account))
      },
      signIn: async (companyId, password) => {
        const account = stored.find((a) => a.id === companyId)
        if (!account) throw new Error('Azienda non trovata')
        if (!password.trim()) throw new Error('Inserisci la password')
        const hash = await hashPassword(companyId, password)
        if (hash !== account.passwordHash) throw new Error('Password non corretta')
        localStorage.setItem(SESSION_KEY, companyId)
        setCompany(strip(account))
      },
      signOut: () => {
        localStorage.removeItem(SESSION_KEY)
        setCompany(null)
      },
      resetAll: () => {
        wipeRegiaStorage()
        localStorage.setItem('regia-storage-version', '3')
        setStored([])
        setCompany(null)
      },
    }
  }, [company, stored])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
