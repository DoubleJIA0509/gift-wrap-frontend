import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const dataDir = path.join(root, 'server', 'data')
export const mediaDir = path.join(dataDir, 'media')
const dbFile = path.join(dataDir, 'db.json')

function blank() {
  const now = new Date().toISOString()
  return {
    codes: [
      {
        code: 'WRAP-DEMO-0001',
        maxUses: 50,
        uses: 0,
        expiresAt: null,
        note: '本地试用',
        createdAt: now,
      },
    ],
    redemptions: [],
    gifts: [],
    shares: [],
    patterns: [],
    orders: [],
  }
}

export function load() {
  fs.mkdirSync(mediaDir, { recursive: true })
  if (!fs.existsSync(dbFile)) {
    const db = blank()
    save(db)
    return db
  }
  const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'))
  db.codes ||= []
  db.redemptions ||= []
  db.gifts ||= []
  db.shares ||= []
  db.patterns ||= []
  db.orders ||= []
  if (!db.codes.some((item) => item.code === 'WRAP-DEMO-0001')) {
    db.codes.unshift(blank().codes[0])
    save(db)
  }
  return db
}

export function save(db) {
  fs.mkdirSync(dataDir, { recursive: true })
  const tmp = `${dbFile}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2))
  fs.renameSync(tmp, dbFile)
}

export function uid(bytes = 8) {
  return crypto.randomBytes(bytes).toString('hex').slice(0, bytes)
}

export function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const block = () =>
    Array.from({ length: 4 }, () => alphabet[crypto.randomInt(alphabet.length)]).join('')
  return `WRAP-${block()}-${block()}`
}

export function codeError(row) {
  if (!row) return '兑换码不存在'
  if (row.expiresAt && Date.parse(row.expiresAt) < Date.now()) return '兑换码已过期'
  if (row.uses >= row.maxUses) return '兑换码次数已用完'
  return ''
}

export function sameSecret(a, b) {
  const left = Buffer.from(String(a))
  const right = Buffer.from(String(b))
  if (left.length !== right.length || left.length === 0) return false
  return crypto.timingSafeEqual(left, right)
}
