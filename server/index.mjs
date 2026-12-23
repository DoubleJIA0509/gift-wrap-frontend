import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import multer from 'multer'
import { codeError, dataDir, load, makeCode, mediaDir, sameSecret, save, uid } from './store.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const prod = process.argv.includes('--prod')
const port = Number(process.env.PORT || 8787)
const adminKey = process.env.ADMIN_KEY || 'wrap-admin'
const db = load()

function lanOrigin() {
  let ip = '127.0.0.1'
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) ip = net.address
    }
  }
  return `http://${ip}:${port}`
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(mediaDir, { recursive: true })
    cb(null, mediaDir)
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase()
    const ok = ['.mp3', '.wav', '.m4a', '.ogg', '.png', '.jpg', '.jpeg', '.webp', '.gif']
    cb(null, `${uid(12)}${ok.includes(ext) ? ext : ''}`)
  },
})
const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
})

function requireAdmin(req, res, next) {
  if (req.get('x-admin-key') !== adminKey) {
    res.status(401).json({ error: '管理密钥不正确' })
    return
  }
  next()
}

function publicGift(gift, content) {
  const locked = Boolean(gift.unlockAt && Date.parse(gift.unlockAt) > Date.now())
  const base = {
    id: gift.id,
    title: gift.title,
    fromName: gift.fromName,
    theme: gift.theme,
    unlockAt: gift.unlockAt,
    needsPass: Boolean(gift.passphrase),
    locked,
    views: gift.views,
  }
  if (!content || locked) return base
  return {
    ...base,
    letter: gift.letter,
    audio: gift.audio ? `/media/${gift.audio}` : '',
    images: (gift.images || []).map((name) => `/media/${name}`),
    replies: gift.replies || [],
  }
}

const app = express()
app.use(express.json({ limit: '30mb' }))
app.use('/media', express.static(mediaDir))

app.get('/api/patterns', (req, res) => {
  res.json({ patterns: db.patterns || [] })
})

app.get('/api/health', (req, res) => {
  res.json({ ok: true, adminHint: '本地默认管理密钥是 wrap-admin' })
})

app.get('/api/host', (req, res) => {
  res.json({ origin: lanOrigin(), local: `http://127.0.0.1:${port}` })
})

app.post('/api/redeem', (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase()
  const row = db.codes.find((item) => item.code.toUpperCase() === code)
  const error = codeError(row)
  if (error) {
    res.status(400).json({ error })
    return
  }
  row.uses += 1
  db.redemptions.unshift({
    code: row.code,
    designName: String(req.body?.designName || '').slice(0, 80),
    at: new Date().toISOString(),
  })
  db.redemptions = db.redemptions.slice(0, 300)
  save(db)
  res.json({ ok: true, code: row.code, remaining: row.maxUses - row.uses })
})

app.post('/api/images/remove-background', multer({ storage: multer.memoryStorage(), limits: { fileSize: 12 * 1024 * 1024 } }).single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: '请先选择一张照片' })
  const mode = req.query.mode === 'high' ? 'high' : 'fast'
  try {
    const form = new FormData()
    form.append('file', new Blob([req.file.buffer], { type: req.file.mimetype || 'image/png' }), req.file.originalname || 'photo.png')
    const response = await fetch(`http://127.0.0.1:8000/remove-bg?mode=${mode}`, { method: 'POST', body: form })
    if (!response.ok) {
      const message = await response.text()
      return res.status(502).json({ error: `本地抠图服务返回错误：${message.slice(0, 180)}` })
    }
    res.set('X-RemoveBG-Mode', mode)
    res.type('png').send(Buffer.from(await response.arrayBuffer()))
  } catch (error) {
    res.status(502).json({ error: `连不上本地抠图服务，请确认 8000 端口的 PowerShell 窗口还开着：${error.message || '不可用'}` })
  }
})

app.post('/api/gifts', upload.fields([{ name: 'audio', maxCount: 1 }, { name: 'images', maxCount: 8 }]), (req, res) => {
  const title = String(req.body?.title || '一份心意').slice(0, 40)
  const letter = String(req.body?.letter || '').slice(0, 2000)
  const audio = req.files?.audio?.[0]?.filename || ''
  if (!letter.trim() && !audio) {
    res.status(400).json({ error: '请写一段话，或上传一段音频' })
    return
  }
  const gift = {
    id: uid(8),
    title,
    letter,
    fromName: String(req.body?.fromName || '').slice(0, 40),
    passphrase: String(req.body?.passphrase || '').trim().slice(0, 40),
    unlockAt: req.body?.unlockAt ? new Date(req.body.unlockAt).toISOString() : '',
    theme: {
      base: String(req.body?.base || '#fff7f2').slice(0, 20),
      ink: String(req.body?.ink || '#9a2f3a').slice(0, 20),
      accent: String(req.body?.accent || '#c6a15b').slice(0, 20),
    },
    audio,
    images: (req.files?.images || []).map((file) => file.filename),
    replies: [],
    views: 0,
    createdAt: new Date().toISOString(),
    lastViewedAt: '',
  }
  db.gifts.unshift(gift)
  save(db)
  const base = String(process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '')
  res.json({ id: gift.id, url: base ? `${base}/gift/${gift.id}` : `/gift/${gift.id}` })
})

app.get('/api/gifts/:id', (req, res) => {
  const gift = db.gifts.find((item) => item.id === req.params.id)
  if (!gift) {
    res.status(404).json({ error: '找不到这份礼物' })
    return
  }
  gift.views += 1
  gift.lastViewedAt = new Date().toISOString()
  save(db)
  res.json(publicGift(gift, false))
})

app.post('/api/gifts/:id/open', (req, res) => {
  const gift = db.gifts.find((item) => item.id === req.params.id)
  if (!gift) {
    res.status(404).json({ error: '找不到这份礼物' })
    return
  }
  if (gift.unlockAt && Date.parse(gift.unlockAt) > Date.now()) {
    res.status(423).json({ error: '还没到打开的时间', gift: publicGift(gift, false) })
    return
  }
  if (gift.passphrase && !sameSecret(req.body?.passphrase || '', gift.passphrase)) {
    res.status(401).json({ error: gift.passphrase ? '暗号不对' : '打不开' })
    return
  }
  res.json(publicGift(gift, true))
})

app.post('/api/gifts/:id/replies', (req, res) => {
  const gift = db.gifts.find((item) => item.id === req.params.id)
  if (!gift) {
    res.status(404).json({ error: '找不到这份礼物' })
    return
  }
  const text = String(req.body?.text || '').trim().slice(0, 500)
  if (!text) {
    res.status(400).json({ error: '请写一句回复' })
    return
  }
  gift.replies.push({
    author: String(req.body?.author || '收礼人').slice(0, 40),
    text,
    at: new Date().toISOString(),
  })
  save(db)
  res.json({ ok: true })
})

app.post('/api/shares', (req, res) => {
  const image = String(req.body?.image || '')
  const match = image.match(/^data:image\/jpeg;base64,(.+)$/)
  if (!match) {
    res.status(400).json({ error: '缺少预览图' })
    return
  }
  const id = uid(10)
  fs.writeFileSync(path.join(mediaDir, `${id}.jpg`), Buffer.from(match[1], 'base64'))
  db.shares.unshift({
    id,
    title: String(req.body?.title || '包装预览').slice(0, 40),
    box: req.body?.box || null,
    createdAt: new Date().toISOString(),
    file: `${id}.jpg`,
  })
  save(db)
  res.json({ id, url: `/share/${id}` })
})

app.get('/api/shares/:id', (req, res) => {
  const share = db.shares.find((item) => item.id === req.params.id)
  if (!share) {
    res.status(404).json({ error: '找不到这份预览' })
    return
  }
  res.json({ ...share, image: `/media/${share.file}` })
})

app.get('/api/admin/overview', requireAdmin, (req, res) => {
  res.json({
    codes: db.codes,
    redemptions: db.redemptions.slice(0, 100),
    gifts: db.gifts.map((gift) => ({
      ...gift,
      audio: gift.audio ? `/media/${gift.audio}` : '',
      images: (gift.images || []).map((name) => `/media/${name}`),
    })),
    shares: db.shares,
    patterns: db.patterns || [],
    orders: db.orders || [],
  })
})

app.post('/api/admin/codes', requireAdmin, (req, res) => {
  const count = Math.min(100, Math.max(1, Number(req.body?.count) || 1))
  const maxUses = Math.min(1000, Math.max(1, Number(req.body?.maxUses) || 1))
  const expiresAt = req.body?.expiresAt ? new Date(req.body.expiresAt).toISOString() : ''
  const note = String(req.body?.note || '').slice(0, 40)
  const created = []
  for (let i = 0; i < count; i += 1) {
    const row = { code: makeCode(), maxUses, uses: 0, expiresAt, note, createdAt: new Date().toISOString() }
    db.codes.unshift(row)
    created.push(row)
  }
  save(db)
  res.json({ codes: created })
})


app.post('/api/admin/patterns', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 40)
  const category = String(req.body?.category || 'mixed').slice(0, 30)
  const theme = String(req.body?.theme || 'birthday').slice(0, 30)
  const hex = /^#[0-9a-f]{6}$/i
  const base = String(req.body?.base || '#fff7f2')
  const ink = String(req.body?.ink || '#d88c80')
  const accent = String(req.body?.accent || '#f2c1b3')
  if (!name || !hex.test(base) || !hex.test(ink) || !hex.test(accent)) {
    res.status(400).json({ error: '请填写模板名称与有效的颜色值' })
    return
  }
  const pattern = { id: `custom-${uid(5)}`, name, category, themes: [theme], base, ink, accent, createdAt: new Date().toISOString() }
  db.patterns.unshift(pattern)
  save(db)
  res.json({ pattern })
})

app.post('/api/admin/orders', requireAdmin, (req, res) => {
  const order = {
    id: `ORD-${uid(5).toUpperCase()}`,
    customer: String(req.body?.customer || '未填写').slice(0, 60),
    product: String(req.body?.product || '包装纸设计').slice(0, 80),
    amount: Math.max(0, Number(req.body?.amount) || 0),
    status: String(req.body?.status || '待处理').slice(0, 20),
    note: String(req.body?.note || '').slice(0, 200),
    createdAt: new Date().toISOString(),
  }
  db.orders.unshift(order)
  save(db)
  res.json({ order })
})

app.use((error, req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }
  res.status(400).json({ error: error.message || '请求没有完成' })
})

if (!prod) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    root,
    server: { middlewareMode: true },
    appType: 'spa',
  })
  app.use(vite.middlewares)
} else {
  const dist = path.join(root, 'dist')
  app.use(express.static(dist))
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/media')) {
      next()
      return
    }
    res.sendFile(path.join(dist, 'index.html'))
  })
}

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`礼纸工作台  http://127.0.0.1:${port}`)
  console.log(`同一 Wi-Fi  ${lanOrigin()}`)
  console.log('试用兑换码  WRAP-DEMO-0001')
  console.log('管理密钥    wrap-admin')
})

server.on('error', (error) => {
  console.error(error)
  process.exit(1)
})
