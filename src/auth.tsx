import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { COMPANY_COLORS, initialsFrom, uid } from './lib'
import { migrateStorage } from './persist'
import type { Company, Person, UserRole } from './types'

const COMPANIES_KEY = 'regia-companies'
const PEOPLE_KEY = 'regia-people'
const SESSION_KEY = 'regia-session'

export type SessionCompany = Company
export type SessionPerson = Person

type StoredCompany = Company & { passwordHash: string }
type StoredPerson = Person & { passwordHash: string }

type SessionShape = {
  personId: string | null
  companyId: string | null
}

type AuthCtx = {
  person: SessionPerson | null
  company: SessionCompany | null
  companies: SessionCompany[]
  registerPerson: (name: string, password: string, role: UserRole) => Promise<void>
  signInPerson: (name: string, password: string, role: UserRole) => Promise<void>
  createCompany: (name: string, password: string, color?: string) => Promise<void>
  joinCompany: (companyId: string, password: string) => Promise<void>
  joinCompanyByUsername: (username: string, password: string) => Promise<void>
  leaveCompany: () => void
  signOut: () => void
}

const AuthContext = createContext<AuthCtx | null>(null)

migrateStorage()

function stripCompany(account: StoredCompany): SessionCompany {
  return { id: account.id, name: account.name, color: account.color, initials: account.initials }
}

function stripPerson(account: StoredPerson): SessionPerson {
  return { id: account.id, name: account.name, role: account.role }
}

function readCompanies(): StoredCompany[] {
  try {
    const raw = localStorage.getItem(COMPANIES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as StoredCompany[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeCompanies(accounts: StoredCompany[]) {
  localStorage.setItem(COMPANIES_KEY, JSON.stringify(accounts))
}

function readPeople(): StoredPerson[] {
  try {
    const raw = localStorage.getItem(PEOPLE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as StoredPerson[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writePeople(accounts: StoredPerson[]) {
  localStorage.setItem(PEOPLE_KEY, JSON.stringify(accounts))
}

function readSession(): SessionShape {
  const raw = localStorage.getItem(SESSION_KEY)
  if (!raw) return { personId: null, companyId: null }
  try {
    const parsed = JSON.parse(raw) as SessionShape
    if (parsed && typeof parsed === 'object' && ('companyId' in parsed || 'personId' in parsed)) {
      return {
        personId: typeof parsed.personId === 'string' ? parsed.personId : null,
        companyId: typeof parsed.companyId === 'string' ? parsed.companyId : null,
      }
    }
  } catch {
    return { personId: null, companyId: raw }
  }
  return { personId: null, companyId: raw }
}

function writeSession(personId: string | null, companyId: string | null) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ personId, companyId }))
}

async function hashPassword(id: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`${id}:${password}`)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function findPersonByName(people: StoredPerson[], name: string) {
  const folded = name.trim().toLowerCase()
  return people.find((p) => p.name.trim().toLowerCase() === folded) ?? null
}

function findCompanyByName(companies: StoredCompany[], name: string) {
  const folded = name.trim().toLowerCase()
  return companies.find((c) => c.name.trim().toLowerCase() === folded) ?? null
}

const ROLE_LABEL: Record<UserRole, string> = {
  smm: 'social media manager',
  owner: 'imprenditore',
}

export function roleLabel(role: UserRole) {
  return role === 'smm' ? 'Social media manager' : 'Imprenditore'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [storedCompanies, setStoredCompanies] = useState<StoredCompany[]>(() => readCompanies())
  const [storedPeople, setStoredPeople] = useState<StoredPerson[]>(() => readPeople())
  const [session, setSession] = useState<SessionShape>(() => readSession())

  const person = useMemo(() => {
    if (!session.personId) return null
    const found = storedPeople.find((p) => p.id === session.personId)
    return found ? stripPerson(found) : null
  }, [session.personId, storedPeople])

  const company = useMemo(() => {
    if (!session.companyId) return null
    const found = storedCompanies.find((c) => c.id === session.companyId)
    return found ? stripCompany(found) : null
  }, [session.companyId, storedCompanies])

  const value = useMemo<AuthCtx>(() => {
    function setLiveSession(personId: string | null, companyId: string | null) {
      writeSession(personId, companyId)
      setSession({ personId, companyId })
    }

    return {
      person,
      company,
      companies: storedCompanies.map(stripCompany),
      registerPerson: async (name, password, role) => {
        const trimmed = name.trim()
        if (!trimmed) throw new Error('Inserisci il tuo nome')
        if (!password.trim()) throw new Error('Inserisci la password')
        if (findPersonByName(storedPeople, trimmed)) {
          throw new Error('Questo nome è già registrato. Accedi.')
        }
        const id = uid()
        const account: StoredPerson = {
          id,
          name: trimmed,
          role,
          passwordHash: await hashPassword(id, password),
        }
        const next = [...storedPeople, account]
        writePeople(next)
        setStoredPeople(next)
        setLiveSession(id, null)
      },
      signInPerson: async (name, password, role) => {
        const trimmed = name.trim()
        if (!trimmed) throw new Error('Inserisci il tuo nome')
        if (!password.trim()) throw new Error('Inserisci la password')
        const account = findPersonByName(storedPeople, trimmed)
        if (!account) throw new Error('Account non trovato. Registrati.')
        if (account.role !== role) {
          throw new Error(`Questo account è da ${ROLE_LABEL[account.role]}. Usa l’ingresso giusto.`)
        }
        const hash = await hashPassword(account.id, password)
        if (hash !== account.passwordHash) throw new Error('Password non corretta')
        setLiveSession(account.id, null)
      },
      createCompany: async (name, password, color) => {
        const trimmed = name.trim()
        if (!trimmed) throw new Error('Inserisci il nome dell’azienda')
        if (!password.trim()) throw new Error('Inserisci la password')

        let personId = person?.id ?? null
        if (!personId) {
          const existing = findPersonByName(storedPeople, trimmed)
          if (existing) {
            const hash = await hashPassword(existing.id, password)
            if (hash !== existing.passwordHash) {
              throw new Error('Esiste già un account con questo nome. Accedi come imprenditore.')
            }
            personId = existing.id
          } else {
            const ownerId = uid()
            const owner: StoredPerson = {
              id: ownerId,
              name: trimmed,
              role: 'owner',
              passwordHash: await hashPassword(ownerId, password),
            }
            const nextPeople = [...storedPeople, owner]
            writePeople(nextPeople)
            setStoredPeople(nextPeople)
            personId = ownerId
          }
        }

        const id = uid()
        const account: StoredCompany = {
          id,
          name: trimmed,
          color: color || COMPANY_COLORS[storedCompanies.length % COMPANY_COLORS.length],
          initials: initialsFrom(trimmed),
          passwordHash: await hashPassword(id, password),
        }
        const nextCompanies = [...storedCompanies, account]
        writeCompanies(nextCompanies)
        setStoredCompanies(nextCompanies)
        setLiveSession(personId, id)
      },
      joinCompany: async (companyId, password) => {
        if (!person) throw new Error('Registrati o accedi prima di scegliere l’azienda')
        const account = storedCompanies.find((c) => c.id === companyId)
        if (!account) throw new Error('Azienda non trovata')
        if (!password.trim()) throw new Error('Inserisci la password')
        const hash = await hashPassword(companyId, password)
        if (hash !== account.passwordHash) throw new Error('Password non corretta')
        setLiveSession(person.id, companyId)
      },
      joinCompanyByUsername: async (username, password) => {
        if (!person) throw new Error('Registrati o accedi prima di entrare nell’azienda')
        const trimmed = username.trim()
        if (!trimmed) throw new Error('Inserisci lo username dell’azienda')
        if (!password.trim()) throw new Error('Inserisci la password')
        const account = findCompanyByName(storedCompanies, trimmed)
        if (!account) throw new Error('Azienda non trovata')
        const hash = await hashPassword(account.id, password)
        if (hash !== account.passwordHash) throw new Error('Password non corretta')
        setLiveSession(person.id, account.id)
      },
      leaveCompany: () => {
        setLiveSession(person?.id ?? null, null)
      },
      signOut: () => {
        setLiveSession(null, null)
      },
    }
  }, [company, person, storedCompanies, storedPeople])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
