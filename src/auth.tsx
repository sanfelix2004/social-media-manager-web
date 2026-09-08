import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

const USERS_KEY = 'regia-accounts'
const SESSION_KEY = 'regia-session'

export type AuthUser = {
  email: string
  name: string
}

type Account = AuthUser & { passwordHash: string }

type AuthCtx = {
  user: AuthUser | null
  error: string | null
  signIn: (email: string, password: string) => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<void>
  signOut: () => void
}

const AuthContext = createContext<AuthCtx | null>(null)

function readAccounts(): Account[] {
  try {
    const raw = localStorage.getItem(USERS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as Account[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeAccounts(accounts: Account[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(accounts))
}

function readSession(): AuthUser | null {
  try {
    const email = localStorage.getItem(SESSION_KEY)
    if (!email) return null
    const account = readAccounts().find((a) => a.email === email)
    return account ? { email: account.email, name: account.name } : null
  } catch {
    return null
  }
}

async function hashPassword(email: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`${email.trim().toLowerCase()}:${password}`)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readSession())
  const [error, setError] = useState<string | null>(null)

  const value = useMemo<AuthCtx>(() => {
    return {
      user,
      error,
      signIn: async (email, password) => {
        setError(null)
        const key = normalizeEmail(email)
        const account = readAccounts().find((a) => a.email === key)
        if (!account) throw new Error('Account non trovato. Crea un account.')
        const hash = await hashPassword(key, password)
        if (hash !== account.passwordHash) throw new Error('Password non corretta')
        localStorage.setItem(SESSION_KEY, key)
        setUser({ email: account.email, name: account.name })
      },
      signUp: async (name, email, password) => {
        setError(null)
        const key = normalizeEmail(email)
        const trimmedName = name.trim()
        if (!trimmedName) throw new Error('Inserisci il nome')
        if (password.length < 6) throw new Error('La password deve avere almeno 6 caratteri')
        const accounts = readAccounts()
        if (accounts.some((a) => a.email === key)) throw new Error('Questa email è già registrata. Accedi.')
        const passwordHash = await hashPassword(key, password)
        const account: Account = { email: key, name: trimmedName, passwordHash }
        writeAccounts([...accounts, account])
        localStorage.setItem(SESSION_KEY, key)
        setUser({ email: key, name: trimmedName })
      },
      signOut: () => {
        localStorage.removeItem(SESSION_KEY)
        setUser(null)
        setError(null)
      },
    }
  }, [user, error])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
