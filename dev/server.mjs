// Backend locale per sviluppare senza account Supabase: `npm run dev:local`.
// Copre solo le chiamate che fa l'app (Auth, REST con filtri semplici, RPC) sopra
// lo stesso schema e le stesse regole RLS della produzione. Ascolta solo su 127.0.0.1.
import { spawn } from 'node:child_process'
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { asUser, openDb } from './db.mjs'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const PORT = Number(process.env.REGIA_API_PORT ?? 54321)
const dir = process.argv.includes('--memory') ? undefined : '.local-db'
const db = await openDb(dir)
// La chiave resta nel database locale: riavviare il server non fa uscire nessuno.
await db.exec('create table if not exists auth.dev_secret (value text not null)')
await db.query('insert into auth.dev_secret select $1 where not exists (select 1 from auth.dev_secret)', [randomBytes(32).toString('hex')])
const SECRET = (await db.query('select value from auth.dev_secret')).rows[0].value
const recoveries = new Map()

const b64 = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url')
const sign = (body) => createHmac('sha256', SECRET).update(body).digest('base64url')
const hash = (pw, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(pw, salt, 32).toString('hex')}`
const verify = (pw, stored) => timingSafeEqual(Buffer.from(hash(pw, stored.split(':')[0])), Buffer.from(stored))

function readToken(header) {
  const [h, p, s] = (header ?? '').replace('Bearer ', '').split('.')
  if (!s || sign(`${h}.${p}`) !== s) return null
  const claims = JSON.parse(Buffer.from(p, 'base64url').toString())
  return claims.exp * 1000 > Date.now() ? claims.sub : null
}
const publicUser = (u) => ({
  id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email,
  user_metadata: u.raw_user_meta_data, app_metadata: { provider: 'email' }, created_at: u.created_at,
})
function session(u) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, role: 'authenticated', email: u.email, exp })}`
  const refresh_token = `${u.id}.${sign(`refresh:${u.id}`)}`
  return { access_token: `${body}.${sign(body)}`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token, user: publicUser(u) }
}
const fail = (status, code, msg) => Object.assign(new Error(msg), { status, body: { code, error_code: code, msg, message: msg } })
const userBy = async (column, value) => (await db.query(`select * from auth.users where ${column} = $1`, [value])).rows[0]

async function auth(path, url, req, body) {
  if (path === 'signup') {
    const email = String(body.email).toLowerCase()
    if (String(body.password).length < 8) throw fail(422, 'weak_password', 'Password should be at least 8 characters')
    if (await userBy('email', email)) throw fail(422, 'user_already_exists', 'User already registered')
    const { rows } = await db.query(
      'insert into auth.users (email, password_hash, raw_user_meta_data) values ($1, $2, $3) returning *',
      [email, hash(body.password), body.data ?? {}],
    )
    return session(rows[0])
  }
  if (path === 'token' && url.searchParams.get('grant_type') === 'password') {
    const u = await userBy('email', String(body.email).toLowerCase())
    if (!u || !verify(body.password, u.password_hash)) throw fail(400, 'invalid_credentials', 'Invalid login credentials')
    return session(u)
  }
  if (path === 'token') {
    const [uid, signature] = String(body.refresh_token).split('.')
    const u = signature && signature === sign(`refresh:${uid}`) ? await userBy('id', uid) : null
    if (!u) throw fail(400, 'refresh_token_not_found', 'Invalid Refresh Token')
    return session(u)
  }
  if (path === 'recover') {
    const u = await userBy('email', String(body.email).toLowerCase())
    if (u) {
      const token = randomUUID()
      recoveries.set(token, { id: u.id, to: url.searchParams.get('redirect_to') })
      console.log(`\n  Link per la nuova password di ${u.email}:\n  http://127.0.0.1:${PORT}/auth/v1/verify?token=${token}\n`)
    }
    return {}
  }
  if (path === 'logout') return {}
  if (path === 'user') {
    const uid = readToken(req.headers.authorization)
    if (!uid) throw fail(401, 'bad_jwt', 'invalid JWT')
    if (req.method === 'PUT' && body.password) {
      await db.query('update auth.users set password_hash = $1 where id = $2', [hash(body.password), uid])
    }
    return publicUser(await userBy('id', uid))
  }
  throw fail(404, 'not_found', path)
}

const ident = (name) => {
  if (!/^[a-z_]+$/.test(name)) throw fail(400, 'PGRST100', `Nome non valido: ${name}`)
  return `"${name}"`
}

async function rest(path, url, req, body) {
  const uid = readToken(req.headers.authorization)
  // Come Supabase: un token non valido è un errore, non un visitatore anonimo.
  if (!uid && (req.headers.authorization ?? '').split('.').length === 3) throw fail(401, 'PGRST301', 'JWT non valido')
  if (path.startsWith('rpc/')) {
    const names = Object.keys(body ?? {})
    const args = names.map((n, i) => `${ident(n)} => $${i + 1}`).join(', ')
    const { rows } = await asUser(db, uid, (tx) => tx.query(`select to_json(f) as out from ${ident(path.slice(4))}(${args}) f`, names.map((n) => body[n])))
    return rows[0]?.out ?? null
  }
  const params = []
  const bind = (v) => `$${params.push(v)}`
  const where = []
  let order = ''
  let page = ''
  for (const [key, raw] of url.searchParams) {
    if (key === 'select' || key === 'columns') continue
    if (key === 'order') order = ` order by ${raw.split(',').map((o) => { const [c, d] = o.split('.'); return `${ident(c)} ${d === 'desc' ? 'desc' : 'asc'}` }).join(', ')}`
    else if (key === 'limit' || key === 'offset') page += ` ${key} ${Number(raw)}`
    else {
      const [op, ...rest] = raw.split('.')
      const value = rest.join('.')
      if (op === 'eq') where.push(`${ident(key)} = ${bind(value)}`)
      else if (op === 'is' && value === 'null') where.push(`${ident(key)} is null`)
      else throw fail(400, 'PGRST100', `Filtro non gestito in locale: ${raw}`)
    }
  }
  const cols = (url.searchParams.get('select') ?? '*').split(',').map((c) => (c === '*' ? '*' : ident(c))).join(', ')
  const filter = () => (where.length ? ` where ${where.join(' and ')}` : '')
  const table = `public.${ident(path)}`
  const returning = (req.headers.prefer ?? '').includes('return=representation') ? ` returning ${cols}` : ''
  let sql
  if (req.method === 'GET') sql = `select ${cols} from ${table}${filter()}${order}${page}`
  else if (req.method === 'DELETE') sql = `delete from ${table}${filter()}${returning}`
  else if (req.method === 'PATCH') sql = `update ${table} set ${Object.keys(body).map((k) => `${ident(k)} = ${bind(body[k])}`).join(', ')}${filter()}${returning}`
  else {
    const list = Array.isArray(body) ? body : [body]
    const keys = [...new Set(list.flatMap(Object.keys))]
    sql = `insert into ${table} (${keys.map(ident).join(', ')}) values ${list.map((r) => `(${keys.map((k) => bind(r[k])).join(', ')})`).join(', ')}${returning}`
  }
  const { rows } = await asUser(db, uid, (tx) => tx.query(sql, params))
  if ((req.headers.accept ?? '').includes('vnd.pgrst.object')) {
    if (rows.length !== 1) throw fail(406, 'PGRST116', 'Cannot coerce the result to a single JSON object')
    return rows[0]
  }
  return rows
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`)
  const head = {
    'Access-Control-Allow-Origin': req.headers.origin ?? '*',
    'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] ?? '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE',
    'Content-Type': 'application/json',
  }
  if (req.method === 'OPTIONS') return res.writeHead(204, head).end()
  try {
    if (url.pathname === '/auth/v1/verify') {
      const found = recoveries.get(url.searchParams.get('token'))
      if (!found) throw fail(403, 'otp_expired', 'Link scaduto')
      const s = session(await userBy('id', found.id))
      const hashPart = new URLSearchParams({ access_token: s.access_token, refresh_token: s.refresh_token, expires_in: '3600', expires_at: String(s.expires_at), token_type: 'bearer', type: 'recovery' })
      return res.writeHead(303, { Location: `${found.to}#${hashPart}` }).end()
    }
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = raw ? JSON.parse(raw) : undefined
    const [, area, , ...rest_] = url.pathname.split('/')
    const path = rest_.join('/')
    let out
    if (area === 'auth') out = await auth(path, url, req, body)
    else if (area === 'rest') out = await rest(path, url, req, body)
    else if (area === 'promemoria') { console.log('  Promemoria (non inviato, siamo in locale):', path, body); out = { success: 'true' } }
    else throw fail(404, 'not_found', url.pathname)
    res.writeHead(200, head).end(JSON.stringify(out))
  } catch (e) {
    const status = e.status ?? (e.code === '42501' ? 403 : 400)
    if (!e.status && e.code !== 'P0001') console.error('  SQL:', e.message)
    res.writeHead(status, head).end(JSON.stringify(e.body ?? { code: e.code ?? 'XX000', message: e.message }))
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`  Backend locale su http://127.0.0.1:${PORT}`)
  if (process.argv.includes('--api-only')) return
  const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_SUPABASE_URL: `http://127.0.0.1:${PORT}`,
      VITE_SUPABASE_PUBLISHABLE_KEY: 'locale',
      VITE_REMINDER_ENDPOINT: `http://127.0.0.1:${PORT}/promemoria/v1`,
    },
  })
  vite.on('exit', (code) => process.exit(code ?? 0))
})
