import { jsPDF } from 'jspdf'
import { renderToCanvas, sheetSize } from './render'

export function downloadBlob(blob, filename) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}

function canvasBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality))
}

export async function exportPng(design, images, dpi) {
  const size = sheetSize(design, dpi)
  const { canvas } = renderToCanvas(design, images, size.width, size.height, { watermark: !design.unlocked })
  const blob = await canvasBlob(canvas, 'image/png')
  downloadBlob(blob, `${design.name || '包装纸'}-${size.dpi}dpi.png`)
  return size
}

export async function exportWallpaper(design, images) {
  const { canvas } = renderToCanvas(design, images, 1080, 1920, { watermark: !design.unlocked })
  const blob = await canvasBlob(canvas, 'image/png')
  downloadBlob(blob, `${design.name || '包装纸'}-壁纸.png`)
}

function instructionCanvas(box, dpi) {
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 1000
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fffaf4'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#2a2420'
  ctx.font = '600 54px "Microsoft YaHei", sans-serif'
  ctx.fillText('打印说明', 80, 120)
  ctx.font = '32px "Microsoft YaHei", sans-serif'
  const lines = [
    `纸张成品：${box.paper}（${box.wMm} × ${box.hMm} mm）`,
    `本文件分辨率约 ${dpi} DPI。页面含 3 mm 出血，四角有裁切标记。`,
    '交给打印店时说明：按实际尺寸打印，不要缩放，不要“适合页面”。',
    '家用打印机如果吃不下整张，请改选更小的礼盒规格，或去打印店输出。',
    '先看 3D 礼盒和纸样，确认人脸没有被裁切、二维码没有压到折痕。',
    '二维码要等这份工作台开着、手机和电脑在同一 Wi-Fi 时才能打开。',
    '照片只用于你自己的礼物。底纹是程序绘制的，可以用于这套工作台的印件。',
  ]
  lines.forEach((line, index) => ctx.fillText(line, 80, 220 + index * 78))
  return canvas
}

export async function exportPdf(design, images, dpi) {
  const size = sheetSize(design, dpi)
  const { canvas } = renderToCanvas(design, images, size.width, size.height, { watermark: !design.unlocked })
  const bleed = 3
  const slug = 6
  const pageW = size.box.wMm + bleed * 2 + slug * 2
  const pageH = size.box.hMm + bleed * 2 + slug * 2
  const pdf = new jsPDF({
    orientation: pageW > pageH ? 'l' : 'p',
    unit: 'mm',
    format: [pageW, pageH],
  })
  const art = canvas.toDataURL('image/jpeg', 0.86)
  pdf.addImage(art, 'JPEG', slug, slug, size.box.wMm + bleed * 2, size.box.hMm + bleed * 2)
  pdf.setDrawColor(20)
  pdf.setLineWidth(0.25)
  const x0 = slug + bleed
  const y0 = slug + bleed
  const x1 = x0 + size.box.wMm
  const y1 = y0 + size.box.hMm
  const marks = [
    [x0, 1, x0, slug - 1],
    [1, y0, slug - 1, y0],
    [x1, 1, x1, slug - 1],
    [x1 + 1, y0, pageW - 1, y0],
    [x0, pageH - 1, x0, y1 + 1],
    [1, y1, slug - 1, y1],
    [x1, pageH - 1, x1, y1 + 1],
    [x1 + 1, y1, pageW - 1, y1],
  ]
  marks.forEach(([xa, ya, xb, yb]) => pdf.line(xa, ya, xb, yb))
  pdf.addPage([pageW, pageH], pageW > pageH ? 'l' : 'p')
  const note = instructionCanvas(size.box, size.dpi)
  pdf.addImage(note.toDataURL('image/jpeg', 0.9), 'JPEG', 10, 10, pageW - 20, (pageW - 20) * (note.height / note.width))
  pdf.save(`${design.name || '包装纸'}-印刷.pdf`)
  return size
}
