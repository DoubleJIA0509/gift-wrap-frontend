
import { boxById } from './boxes'
import { drawSticker, fontCss, patternById } from './patterns'

const sprites = new Map()

// 绘制各种主体形状。
function drawShapePath(ctx, shape, cx, cy, rx, ry) {
  ctx.beginPath()

  switch (shape) {
    case 'heart':
      ctx.moveTo(cx, cy + ry * 0.82)
      ctx.bezierCurveTo(
        cx - rx * 1.35, cy + ry * 0.05,
        cx - rx * 0.75, cy - ry * 0.9,
        cx, cy - ry * 0.35
      )
      ctx.bezierCurveTo(
        cx + rx * 0.75, cy - ry * 0.9,
        cx + rx * 1.35, cy + ry * 0.05,
        cx, cy + ry * 0.82
      )
      ctx.closePath()
      break

    case 'oval':
      ctx.ellipse(cx, cy, rx, ry * 0.72, 0, 0, Math.PI * 2)
      break

    case 'scallop': {
      const n = 24
      for (let i = 0; i < n * 2; i++) {
        const angle = i * Math.PI / n
        const radius = i % 2 ? 0.91 : 1
        const x = cx + Math.cos(angle) * rx * radius
        const y = cy + Math.sin(angle) * ry * radius

        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      break
    }

    case 'circle':
    default:
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
      break
  }
}

// 生成 AI 抠图主体或普通照片的绘制图层。
function makeSprite(img, photo) {
  const subjectMode = Boolean(photo.cutoutSrc)

  const key = [
    photo.src,
    photo.cutoutSrc,
    photo.shape,
    photo.border,
    photo.brightness,
    photo.contrast,
    photo.subjectX,
    photo.subjectY,
    photo.subjectScale,
    photo.feather,
    img.width,
    img.height
  ].join('|')

  const cached = sprites.get(key)
  if (cached) return cached

  const border = Math.max(0, Number(photo.border) || 0)
  const filter = `brightness(${photo.brightness || 100}%) contrast(${photo.contrast || 100}%)`

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  // AI 抠图主体：完整保留透明 PNG，只在显示时应用形状蒙版。
  if (subjectMode) {
    const side = 700
    const pad = Math.ceil(border + 3)

    canvas.width = side + pad * 2
    canvas.height = side + pad * 2

    const cx = canvas.width / 2
    const cy = canvas.height / 2
    const rx = side / 2
    const ry = side / 2
    const shape = photo.shape || 'circle'

    // 先在独立画布绘制完整主体。
    const content = document.createElement('canvas')
    content.width = canvas.width
    content.height = canvas.height

    const contentCtx = content.getContext('2d')

    const fit = Math.min(side / img.width, side / img.height)
    const subjectScale = Math.max(
      0.05,
      Number(photo.subjectScale) || 1
    )

    const drawW = img.width * fit * subjectScale
    const drawH = img.height * fit * subjectScale

    const subjectX = Number.isFinite(Number(photo.subjectX))
      ? Number(photo.subjectX)
      : 0.5

    const subjectY = Number.isFinite(Number(photo.subjectY))
      ? Number(photo.subjectY)
      : 0.5

    contentCtx.save()
    contentCtx.filter = filter

    contentCtx.drawImage(
      img,
      cx + (subjectX - 0.5) * side - drawW / 2,
      cy + (subjectY - 0.5) * side - drawH / 2,
      drawW,
      drawH
    )

    contentCtx.restore()

    // 生成形状蒙版。
    const mask = document.createElement('canvas')
    mask.width = canvas.width
    mask.height = canvas.height

    const maskCtx = mask.getContext('2d')

    maskCtx.fillStyle = '#fff'
    drawShapePath(maskCtx, shape, cx, cy, rx, ry)
    maskCtx.fill()

    // 边缘柔化：只柔化形状边缘，不修改原始抠图。
    const feather = Math.max(
      0,
      Math.min(30, Number(photo.feather) || 0)
    )

    if (feather > 0) {
      const softMask = document.createElement('canvas')
      softMask.width = canvas.width
      softMask.height = canvas.height

      const softCtx = softMask.getContext('2d')
      softCtx.filter = `blur(${feather}px)`
      softCtx.drawImage(mask, 0, 0)

      contentCtx.save()
      contentCtx.globalCompositeOperation = 'destination-in'
      contentCtx.drawImage(softMask, 0, 0)
      contentCtx.restore()
    } else {
      contentCtx.save()
      contentCtx.globalCompositeOperation = 'destination-in'
      contentCtx.drawImage(mask, 0, 0)
      contentCtx.restore()
    }

    // 绘制白色边框。
    if (border > 0) {
      ctx.save()
      ctx.fillStyle = '#fff'
      drawShapePath(
        ctx,
        shape,
        cx,
        cy,
        rx + border,
        ry + border
      )
      ctx.fill()
      ctx.restore()
    }

    ctx.drawImage(content, 0, 0)

    sprites.set(key, canvas)
    if (sprites.size > 40) {
      sprites.delete(sprites.keys().next().value)
    }

    return canvas
  }

  // 普通照片。
  const maxSide = 700
  const scale = Math.min(
    1,
    maxSide / Math.max(img.width, img.height)
  )

  const width = Math.max(1, Math.round(img.width * scale))
  const height = Math.max(1, Math.round(img.height * scale))
  const pad = Math.ceil(border + 3)

  canvas.width = width + pad * 2
  canvas.height = height + pad * 2

  const shape = photo.shape || 'original'
  const cx = canvas.width / 2
  const cy = canvas.height / 2

  if (['circle', 'heart', 'oval', 'scallop'].includes(shape)) {
    const rx = Math.min(width, height) / 2
    const ry = rx

    if (border > 0) {
      ctx.save()
      ctx.fillStyle = '#fff'
      drawShapePath(ctx, shape, cx, cy, rx + border, ry + border)
      ctx.fill()
      ctx.restore()
    }

    ctx.save()
    drawShapePath(ctx, shape, cx, cy, rx, ry)
    ctx.clip()

    ctx.filter = filter
    ctx.drawImage(
      img,
      cx - width / 2,
      cy - height / 2,
      width,
      height
    )

    ctx.restore()
  } else if (border > 0) {
    const tmp = document.createElement('canvas')
    tmp.width = canvas.width
    tmp.height = canvas.height

    const brush = tmp.getContext('2d')
    const steps = 16

    for (let i = 0; i < steps; i++) {
      const angle = i / steps * Math.PI * 2

      brush.drawImage(
        img,
        pad + Math.cos(angle) * border,
        pad + Math.sin(angle) * border,
        width,
        height
      )
    }

    brush.globalCompositeOperation = 'source-in'
    brush.fillStyle = '#fff'
    brush.fillRect(0, 0, tmp.width, tmp.height)

    ctx.drawImage(tmp, 0, 0)

    ctx.filter = filter
    ctx.drawImage(img, pad, pad, width, height)
  } else {
    ctx.filter = filter
    ctx.drawImage(img, pad, pad, width, height)
  }

  sprites.set(key, canvas)

  if (sprites.size > 40) {
    sprites.delete(sprites.keys().next().value)
  }

  return canvas
}

function paintPhoto(ctx, photo, spaceW, spaceH, images, hits) {
  // 有 AI 抠图时优先显示透明主体。
  const img = (
    photo.cutoutSrc && images.get(photo.cutoutSrc)
  ) || images.get(photo.src)

  if (!img) return

  const sprite = makeSprite(img, photo)
  const long = Math.max(sprite.width, sprite.height)

  const target = spaceW * (photo.scale || 0.6)
  const dw = sprite.width / long * target
  const dh = sprite.height / long * target

  const cx = photo.x * spaceW
  const cy = photo.y * spaceH
  const rotation = photo.rotation || 0

  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rotation)

  ctx.drawImage(
    sprite,
    -dw / 2,
    -dh / 2,
    dw,
    dh
  )

  ctx.restore()

  hits.push({
    id: photo.id,
    kind: 'photo',
    cx,
    cy,
    hw: dw / 2,
    hh: dh / 2,
    rotation,
    scale: photo.scale || 0.6
  })
}

function paintDecor(ctx, decor, spaceW, spaceH, hits) {
  const cx = decor.x * spaceW
  const cy = decor.y * spaceH

  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(decor.rotation || 0)

  if (decor.type === 'text') {
    const px = Math.max(12, (decor.size || 0.1) * spaceW)

    ctx.fillStyle = decor.color || '#5c3a32'
    ctx.font = `600 ${px}px ${fontCss(decor.font)}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const text = decor.text || ''
    ctx.fillText(text, 0, 0)

    hits.push({
      id: decor.id,
      kind: 'decor',
      cx,
      cy,
      hw: Math.max(16, text.length * px * 0.55),
      hh: px * 0.7
    })
  } else {
    const radius = (decor.scale || 0.16) * spaceW * 0.5

    drawSticker(
      ctx,
      decor.kind,
      0,
      0,
      radius,
      decor.color || '#c23b3a'
    )

    hits.push({
      id: decor.id,
      kind: 'decor',
      cx,
      cy,
      hw: radius,
      hh: radius
    })
  }

  ctx.restore()
}

function paintQr(ctx, qr, width, height, images, hits) {
  const img = images.get(qr.image)
  const size = (qr.size || 0.14) * width
  const cx = qr.x * width
  const cy = qr.y * height

  ctx.save()
  ctx.fillStyle = '#fff'

  ctx.fillRect(
    cx - size / 2 - 8,
    cy - size / 2 - 8,
    size + 16,
    size + 28
  )

  if (img) {
    ctx.drawImage(
      img,
      cx - size / 2,
      cy - size / 2,
      size,
      size
    )
  }

  ctx.fillStyle = '#5c3a32'
  ctx.font = `${Math.max(12, size * 0.12)}px "Microsoft YaHei", sans-serif`
  ctx.textAlign = 'center'
  ctx.fillText('扫码打开', cx, cy + size / 2 + 14)

  ctx.restore()

  hits.push({
    id: qr.id,
    kind: 'qr',
    cx,
    cy,
    hw: size / 2 + 8,
    hh: size / 2 + 18
  })
}

function drawWatermark(ctx, width, height) {
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.rotate(-0.45)

  ctx.fillStyle = 'rgba(90, 48, 36, 0.14)'
  ctx.font = `600 ${Math.round(width / 16)}px "Microsoft YaHei", sans-serif`
  ctx.textAlign = 'center'

  const step = Math.round(width / 5)

  for (let y = -height; y < height; y += step) {
    ctx.fillText('预览 · 未解锁印刷文件', 0, y)
  }

  ctx.restore()
}

export function renderSheet(ctx, width, height, design, images, options = {}) {
  const pattern = patternById(design.patternId)

  const palette = {
    base: design.baseColor,
    ink: design.inkColor,
    accent: design.accentColor
  }

  const density = Math.max(1, Number(design.density) || 4)
  const tile = Math.max(32, Math.round(width / density))

  const tileCanvas = document.createElement('canvas')
  tileCanvas.width = tile
  tileCanvas.height = tile

  const tileCtx = tileCanvas.getContext('2d')

  pattern.draw(tileCtx, tile, palette)

  if (design.patternImage) {
    const image = images.get(design.patternImage)

    if (image) {
      const scale = Math.max(
        0.2,
        Number(design.patternScale) || 100
      ) / 100

      const side = Math.max(16, tile * scale)

      tileCtx.save()
      tileCtx.globalAlpha = 0.92

      const pat = tileCtx.createPattern(image, 'repeat')

      if (
        pat?.setTransform &&
        typeof DOMMatrix !== 'undefined'
      ) {
        pat.setTransform(
          new DOMMatrix().scale(
            side / image.width,
            side / image.height
          )
        )
      }

      tileCtx.fillStyle = pat || tileCtx.createPattern(image, 'repeat')
      tileCtx.fillRect(0, 0, tile, tile)
      tileCtx.restore()
    }
  }

  const cellHits = []

  for (const photo of design.photos || []) {
    if (!photo.hidden && photo.repeat !== false) {
      paintPhoto(tileCtx, photo, tile, tile, images, cellHits)
    }
  }

  for (const decor of design.decors || []) {
    if (!decor.hidden && decor.repeat !== false) {
      paintDecor(tileCtx, decor, tile, tile, cellHits)
    }
  }

  ctx.clearRect(0, 0, width, height)

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, width, height)
  ctx.clip()

  const tilesY = Math.ceil(height / tile) + 1
  const tilesX = Math.ceil(width / tile) + 1

  for (let y = 0; y < tilesY; y++) {
    for (let x = 0; x < tilesX; x++) {
      ctx.drawImage(tileCanvas, x * tile, y * tile)
    }
  }

  const sheetHits = []

  for (const photo of design.photos || []) {
    if (!photo.hidden && photo.repeat === false) {
      paintPhoto(ctx, photo, width, height, images, sheetHits)
    }
  }

  for (const decor of design.decors || []) {
    if (!decor.hidden && decor.repeat === false) {
      paintDecor(ctx, decor, width, height, sheetHits)
    }
  }

  for (const qr of design.qrs || []) {
    if (!qr.hidden) {
      paintQr(ctx, qr, width, height, images, sheetHits)
    }
  }

  ctx.restore()

  if (options.watermark) {
    drawWatermark(ctx, width, height)
  }

  if (options.selectedId) {
    strokeSelection(ctx, options.selectedId, {
      tile,
      width,
      height,
      cellHits,
      sheetHits
    })
  }

  return {
    tile,
    cellHits,
    sheetHits,
    width,
    height
  }
}

function strokeSelection(ctx, id, layout) {
  const item = layout.sheetHits.find(
    entry => entry.id === id
  )

  if (!item) {
    const cell = layout.cellHits.find(
      entry => entry.id === id
    )

    if (cell) {
      ctx.save()
      ctx.strokeStyle = '#b85f50'
      ctx.lineWidth = 2
      ctx.setLineDash([5, 4])

      for (
        let y = 0;
        y < layout.height + layout.tile;
        y += layout.tile
      ) {
        for (
          let x = 0;
          x < layout.width + layout.tile;
          x += layout.tile
        ) {
          ctx.strokeRect(
            x + cell.cx - cell.hw,
            y + cell.cy - cell.hh,
            cell.hw * 2,
            cell.hh * 2
          )
        }
      }

      ctx.restore()
    }

    return
  }

  if (item.kind !== 'photo') {
    ctx.save()
    ctx.strokeStyle = '#b85f50'
    ctx.lineWidth = 2
    ctx.setLineDash([5, 4])

    ctx.strokeRect(
      item.cx - item.hw,
      item.cy - item.hh,
      item.hw * 2,
      item.hh * 2
    )

    ctx.restore()
    return
  }

  const { cx, cy, hw, hh, rotation = 0 } = item
  const handle = 7

  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rotation)

  ctx.strokeStyle = '#b85f50'
  ctx.fillStyle = '#fffaf5'
  ctx.lineWidth = 2
  ctx.setLineDash([5, 4])

  ctx.strokeRect(
    -hw,
    -hh,
    hw * 2,
    hh * 2
  )

  ctx.setLineDash([])

  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh]
  ]

  for (const [x, y] of corners) {
    ctx.beginPath()
    ctx.arc(x, y, handle, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  // 顶部旋转控制点。
  ctx.beginPath()
  ctx.moveTo(0, -hh)
  ctx.lineTo(0, -hh - 25)
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(0, -hh - 25, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  ctx.restore()
}

export function hitTest(x, y, layout, selectedId = null) {
  if (!layout) return null

  const selected = layout.sheetHits.find(
    entry => entry.id === selectedId
  )

  // 优先检查当前选中照片的缩放和旋转控制点。
  if (selected?.kind === 'photo') {
    const dx = x - selected.cx
    const dy = y - selected.cy

    const c = Math.cos(-(selected.rotation || 0))
    const s = Math.sin(-(selected.rotation || 0))

    const lx = dx * c - dy * s
    const ly = dx * s + dy * c

    const corners = [
      [-selected.hw, -selected.hh],
      [selected.hw, -selected.hh],
      [selected.hw, selected.hh],
      [-selected.hw, selected.hh]
    ]

    for (const [hx, hy] of corners) {
      if (Math.hypot(lx - hx, ly - hy) <= 13) {
        return {
          ...selected,
          action: 'resize'
        }
      }
    }

    if (
      Math.hypot(lx, ly + selected.hh + 25) <= 13
    ) {
      return {
        ...selected,
        action: 'rotate'
      }
    }
  }

  // 检查画布上的独立照片。
  for (
    let i = layout.sheetHits.length - 1;
    i >= 0;
    i--
  ) {
    const item = layout.sheetHits[i]

    const dx = x - item.cx
    const dy = y - item.cy

    const c = Math.cos(-(item.rotation || 0))
    const s = Math.sin(-(item.rotation || 0))

    const lx = dx * c - dy * s
    const ly = dx * s + dy * c

    if (
      Math.abs(lx) <= item.hw &&
      Math.abs(ly) <= item.hh
    ) {
      return {
        ...item,
        space: 'sheet'
      }
    }
  }

  // 检查平铺区域。
  const localX = x % layout.tile
  const localY = y % layout.tile

  for (
    let i = layout.cellHits.length - 1;
    i >= 0;
    i--
  ) {
    const item = layout.cellHits[i]

    const dx = localX - item.cx
    const dy = localY - item.cy

    const c = Math.cos(-(item.rotation || 0))
    const s = Math.sin(-(item.rotation || 0))

    const lx = dx * c - dy * s
    const ly = dx * s + dy * c

    if (
      Math.abs(lx) <= item.hw &&
      Math.abs(ly) <= item.hh
    ) {
      return {
        ...item,
        space: 'cell'
      }
    }
  }

  return null
}

export function sheetSize(design, dpi) {
  const box = boxById(design.boxId)

  let used = dpi

  let width = Math.round(
    (box.wMm / 25.4) * used
  )

  let height = Math.round(
    (box.hMm / 25.4) * used
  )

  while (
    width * height > 16000000 &&
    used > 72
  ) {
    used -= 5

    width = Math.round(
      (box.wMm / 25.4) * used
    )

    height = Math.round(
      (box.hMm / 25.4) * used
    )
  }

  return {
    width,
    height,
    dpi: used,
    box
  }
}

export function renderToCanvas(
  design,
  images,
  width,
  height,
  options
) {
  const canvas = document.createElement('canvas')

  canvas.width = width
  canvas.height = height

  const layout = renderSheet(
    canvas.getContext('2d'),
    width,
    height,
    design,
    images,
    options
  )

  return {
    canvas,
    layout
  }
}
