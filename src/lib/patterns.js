export const CATEGORIES = [
  ['all', '全部'],
  ['plaid', '格纹'],
  ['vstripe', '直条纹'],
  ['dstripe', '斜条纹'],
  ['dot', '波点'],
  ['diamond', '菱格'],
  ['star', '星星'],
  ['sprinkle', '糖针'],
  ['bow', '蝴蝶结'],
  ['mixed', '混合'],
].map(([id, name]) => ({ id, name }))

export const THEMES = [
  ['all', '全部'],
  ['anniversary', '纪念日'],
  ['christmas', '圣诞'],
  ['newyear', '新年'],
  ['birthday', '生日'],
].map(([id, name]) => ({ id, name }))

export const FONTS = [
  { id: 'yahei', label: '黑体', css: '"Microsoft YaHei", "PingFang SC", sans-serif' },
  { id: 'song', label: '宋体', css: '"SimSun", "Songti SC", serif' },
  { id: 'kai', label: '楷体', css: '"KaiTi", "STKaiti", serif' },
  { id: 'script', label: '手写', css: '"Segoe Script", "Comic Sans MS", cursive' },
]

export function fontCss(id) {
  return FONTS.find((item) => item.id === id)?.css || FONTS[0].css
}

function fillBase(ctx, size, palette) {
  ctx.fillStyle = palette.base
  ctx.fillRect(0, 0, size, size)
}

function bands(ctx, size, palette, vertical, parts) {
  let cursor = 0
  parts.forEach((part, index) => {
    const span = part * size
    if (index % 3 !== 2) {
      ctx.fillStyle = index % 2 === 0 ? palette.ink : palette.accent
      if (vertical) ctx.fillRect(cursor, 0, span + 0.5, size)
      else ctx.fillRect(0, cursor, size, span + 0.5)
    }
    cursor += span
  })
}

function diagonals(ctx, size, color, weight, gap, flip) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = size * weight
  ctx.lineCap = 'square'
  const step = size * gap
  for (let i = -size; i <= size * 2; i += step) {
    ctx.beginPath()
    if (flip) {
      ctx.moveTo(i, size)
      ctx.lineTo(i + size, 0)
    } else {
      ctx.moveTo(i, 0)
      ctx.lineTo(i + size, size)
    }
    ctx.stroke()
  }
  ctx.restore()
}

function star(ctx, x, y, r, color) {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? r : r * 0.42
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const px = x + Math.cos(angle) * radius
    const py = y + Math.sin(angle) * radius
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function heart(ctx, x, y, r, color) {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y + r * 0.35)
  ctx.bezierCurveTo(x - r * 1.1, y - r * 0.4, x - r * 0.45, y - r * 1.15, x, y - r * 0.35)
  ctx.bezierCurveTo(x + r * 0.45, y - r * 1.15, x + r * 1.1, y - r * 0.4, x, y + r * 0.35)
  ctx.fill()
  ctx.restore()
}

export function drawBow(ctx, x, y, r, color) {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x - r * 0.55, y, r * 0.48, r * 0.32, -0.5, 0, Math.PI * 2)
  ctx.ellipse(x + r * 0.55, y, r * 0.48, r * 0.32, 0.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, r * 0.18, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(x - r * 0.08, y + r * 0.1)
  ctx.quadraticCurveTo(x - r * 0.7, y + r * 0.7, x - r * 0.25, y + r * 1.05)
  ctx.quadraticCurveTo(x - r * 0.15, y + r * 0.45, x, y + r * 0.12)
  ctx.moveTo(x + r * 0.08, y + r * 0.1)
  ctx.quadraticCurveTo(x + r * 0.7, y + r * 0.75, x + r * 0.2, y + r * 1.1)
  ctx.quadraticCurveTo(x + r * 0.15, y + r * 0.45, x, y + r * 0.12)
  ctx.fill()
  ctx.restore()
}

function snow(ctx, x, y, r, color) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(1, r * 0.12)
  ctx.lineCap = 'round'
  for (let i = 0; i < 6; i += 1) {
    const angle = (i * Math.PI) / 3
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r)
    ctx.stroke()
  }
  ctx.restore()
}

export function drawSticker(ctx, kind, x, y, r, color) {
  if (kind === 'heart') heart(ctx, x, y, r, color)
  else if (kind === 'star') star(ctx, x, y, r, color)
  else if (kind === 'bow') drawBow(ctx, x, y, r, color)
  else if (kind === 'snow') snow(ctx, x, y, r, color)
  else {
    star(ctx, x, y, r * 0.7, color)
    star(ctx, x + r * 0.8, y + r * 0.4, r * 0.35, color)
  }
}

export const PATTERNS = [
  {
    id: 'plaid-soft',
    name: '细格暖纹',
    category: 'plaid',
    themes: ['anniversary', 'birthday'],
    base: '#fff6f1',
    ink: '#e7a599',
    accent: '#f3d2c4',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      ctx.globalAlpha = 0.85
      bands(ctx, size, palette, true, [0.08, 0.17, 0.08, 0.67])
      ctx.globalAlpha = 0.45
      bands(ctx, size, palette, false, [0.08, 0.17, 0.08, 0.67])
      ctx.globalAlpha = 1
    },
  },
  {
    id: 'plaid-bold',
    name: '宽格纹',
    category: 'plaid',
    themes: ['christmas', 'newyear'],
    base: '#f7f3ea',
    ink: '#9a2f3a',
    accent: '#1f6b4a',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      bands(ctx, size, palette, true, [0.22, 0.08, 0.22, 0.48])
      ctx.globalAlpha = 0.55
      bands(ctx, size, palette, false, [0.22, 0.08, 0.22, 0.48])
      ctx.globalAlpha = 1
    },
  },
  {
    id: 'stripe-plain',
    name: '直条纹',
    category: 'vstripe',
    themes: ['birthday', 'anniversary'],
    base: '#f8fbff',
    ink: '#7ea7c9',
    accent: '#f4d6e3',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      bands(ctx, size, palette, true, [0.14, 0.1, 0.14, 0.1, 0.52])
    },
  },
  {
    id: 'stripe-wide',
    name: '宽直条',
    category: 'vstripe',
    themes: ['newyear'],
    base: '#fffaf2',
    ink: '#d4a017',
    accent: '#f0e2c0',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      bands(ctx, size, palette, true, [0.28, 0.12, 0.28, 0.32])
    },
  },
  {
    id: 'stripe-diagonal',
    name: '斜条纹',
    category: 'dstripe',
    themes: ['birthday', 'anniversary'],
    base: '#fff7f2',
    ink: '#e07a5f',
    accent: '#f2c1b3',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      diagonals(ctx, size, palette.ink, 0.055, 0.2, false)
      diagonals(ctx, size, palette.accent, 0.02, 0.2, false)
    },
  },
  {
    id: 'stripe-thin-diagonal',
    name: '细斜纹',
    category: 'dstripe',
    themes: ['anniversary'],
    base: '#f4f7f2',
    ink: '#6d8f71',
    accent: '#d5e2cf',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      diagonals(ctx, size, palette.ink, 0.02, 0.12, false)
    },
  },
  {
    id: 'dot-small',
    name: '小波点',
    category: 'dot',
    themes: ['birthday'],
    base: '#fff8fb',
    ink: '#e56b93',
    accent: '#f7c3d6',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      const n = 5
      const step = size / n
      for (let y = 0; y < n; y += 1) {
        for (let x = 0; x < n; x += 1) {
          ctx.fillStyle = (x + y) % 2 === 0 ? palette.ink : palette.accent
          ctx.beginPath()
          ctx.arc(step * (x + 0.5), step * (y + 0.5), size * 0.028, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    },
  },
  {
    id: 'dot-big',
    name: '大波点',
    category: 'dot',
    themes: ['birthday', 'anniversary'],
    base: '#fffaf3',
    ink: '#ef8b3a',
    accent: '#f6d2a8',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      const step = size / 3
      ctx.fillStyle = palette.ink
      for (let y = 0; y < 3; y += 1) {
        for (let x = 0; x < 3; x += 1) {
          ctx.beginPath()
          ctx.arc(step * (x + 0.5), step * (y + 0.5), size * 0.07, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    },
  },
  {
    id: 'diamond',
    name: '菱格',
    category: 'diamond',
    themes: ['anniversary', 'newyear'],
    base: '#fbf8f2',
    ink: '#b08968',
    accent: '#e6d3b3',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      diagonals(ctx, size, palette.accent, 0.03, 0.25, false)
      diagonals(ctx, size, palette.ink, 0.015, 0.25, true)
    },
  },
  {
    id: 'stars',
    name: '星星',
    category: 'star',
    themes: ['christmas', 'birthday'],
    base: '#f4f7ff',
    ink: '#3d4f8f',
    accent: '#f2c14e',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      star(ctx, size * 0.5, size * 0.42, size * 0.12, palette.accent)
      star(ctx, size * 0.22, size * 0.72, size * 0.05, palette.ink)
      star(ctx, size * 0.76, size * 0.74, size * 0.045, palette.ink)
    },
  },
  {
    id: 'sprinkles',
    name: '糖针',
    category: 'sprinkle',
    themes: ['birthday'],
    base: '#fffdf8',
    ink: '#e35d6a',
    accent: '#49a3a1',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      const spots = [
        [0.2, 0.25, 0.05],
        [0.42, 0.18, 0.03],
        [0.7, 0.28, 0.045],
        [0.28, 0.55, 0.035],
        [0.55, 0.48, 0.05],
        [0.78, 0.62, 0.03],
        [0.35, 0.78, 0.04],
        [0.64, 0.8, 0.028],
      ]
      spots.forEach((spot, index) => {
        ctx.save()
        ctx.translate(spot[0] * size, spot[1] * size)
        ctx.rotate(index)
        ctx.fillStyle = index % 2 ? palette.ink : palette.accent
        ctx.fillRect(-size * spot[2], -size * 0.012, size * spot[2] * 2, size * 0.024)
        ctx.restore()
      })
    },
  },
  {
    id: 'bows',
    name: '蝴蝶结',
    category: 'bow',
    themes: ['birthday', 'anniversary'],
    base: '#fff5f7',
    ink: '#c23b5a',
    accent: '#f0b3c2',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      drawBow(ctx, size * 0.5, size * 0.42, size * 0.16, palette.ink)
      heart(ctx, size * 0.22, size * 0.75, size * 0.035, palette.accent)
      heart(ctx, size * 0.78, size * 0.74, size * 0.03, palette.accent)
    },
  },
  {
    id: 'mixed-holiday',
    name: '节日混合',
    category: 'mixed',
    themes: ['christmas', 'newyear'],
    base: '#f6f8f4',
    ink: '#9a2f3a',
    accent: '#1f6b4a',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      ctx.globalAlpha = 0.35
      diagonals(ctx, size, palette.accent, 0.02, 0.18, false)
      ctx.globalAlpha = 1
      star(ctx, size * 0.3, size * 0.32, size * 0.06, palette.ink)
      snow(ctx, size * 0.7, size * 0.62, size * 0.07, palette.accent)
      heart(ctx, size * 0.72, size * 0.28, size * 0.035, palette.ink)
    },
  },
  {
    id: 'mixed-gold',
    name: '新年点金',
    category: 'mixed',
    themes: ['newyear'],
    base: '#fffaf0',
    ink: '#a6792d',
    accent: '#e8c98a',
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      bands(ctx, size, { ...palette, ink: palette.accent, accent: palette.base }, false, [0.08, 0.84, 0.08])
      star(ctx, size * 0.5, size * 0.48, size * 0.08, palette.ink)
    },
  },
]

export const PRESETS = [
  { id: 'birthday', name: '生日', patternId: 'bows', text: '生日快乐' },
  { id: 'christmas', name: '圣诞', patternId: 'mixed-holiday', text: '圣诞快乐' },
  { id: 'newyear', name: '新年', patternId: 'mixed-gold', text: '新年快乐' },
  { id: 'anniversary', name: '纪念日', patternId: 'diamond', text: '纪念这一天' },
  { id: 'pet', name: '宠物', patternId: 'dot-small', text: '我的小朋友' },
  { id: 'wedding', name: '婚礼', patternId: 'plaid-soft', text: '我们结婚啦' },
]

export function patternById(id) {
  return PATTERNS.find((item) => item.id === id) || PATTERNS[4]
}

export function patternFromPrompt(text) {
  const raw = String(text || '').trim()
  const table = [
    [/圣诞|christmas|红绿|雪/, 'christmas'],
    [/新年|新春|过年|金/, 'newyear'],
    [/结婚|婚礼|婚/, 'wedding'],
    [/纪念|周年/, 'anniversary'],
    [/宠|猫|狗|宠物/, 'pet'],
    [/生日|birthday|蛋糕/, 'birthday'],
  ]
  const hit = table.find(([rule]) => rule.test(raw.toLowerCase()) || rule.test(raw))
  if (hit) return PRESETS.find((item) => item.id === hit[1])
  let hash = 0
  for (const char of raw || '礼物') hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return PRESETS[hash % PRESETS.length]
}


export function registerCustomPattern(item) {
  if (!item?.id || PATTERNS.some((pattern) => pattern.id === item.id)) return
  PATTERNS.unshift({
    ...item,
    draw(ctx, size, palette) {
      fillBase(ctx, size, palette)
      ctx.save()
      ctx.strokeStyle = palette.ink
      ctx.fillStyle = palette.accent
      ctx.lineWidth = Math.max(2, size * 0.018)
      if (item.category === 'dot') {
        for (let y = size * .2; y < size; y += size * .4) for (let x = size * .2; x < size; x += size * .4) { ctx.beginPath(); ctx.arc(x, y, size * .055, 0, Math.PI * 2); ctx.fill() }
      } else if (item.category === 'plaid') {
        for (let n = 0; n <= size; n += size * .25) { ctx.beginPath(); ctx.moveTo(n, 0); ctx.lineTo(n, size); ctx.moveTo(0, n); ctx.lineTo(size, n); ctx.stroke() }
      } else if (item.category === 'vstripe') {
        for (let x = 0; x <= size; x += size * .22) { ctx.fillStyle = palette.ink; ctx.fillRect(x, 0, size * .06, size) }
      } else if (item.category === 'dstripe') diagonals(ctx, size, palette.ink, .035, .2, false)
      else if (item.category === 'diamond') {
        for (let y = -size; y < size * 2; y += size * .25) for (let x = -size; x < size * 2; x += size * .25) { ctx.beginPath(); ctx.moveTo(x, y-size*.12); ctx.lineTo(x+size*.12,y); ctx.lineTo(x,y+size*.12); ctx.lineTo(x-size*.12,y); ctx.closePath(); ctx.stroke() }
      } else {
        for (let y = size * .2; y < size; y += size * .35) for (let x = size * .2; x < size; x += size * .35) star(ctx, x, y, size * .07, palette.ink)
      }
      ctx.restore()
    },
  })
}
