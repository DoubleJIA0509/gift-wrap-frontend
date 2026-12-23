export function makeSample(kind) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 640
  const ctx = canvas.getContext('2d')
  if (kind === 'cat') {
    ctx.fillStyle = '#f4c7a1'
    ctx.beginPath()
    ctx.moveTo(170, 250)
    ctx.lineTo(230, 120)
    ctx.lineTo(300, 230)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(470, 250)
    ctx.lineTo(410, 120)
    ctx.lineTo(340, 230)
    ctx.fill()
    ctx.fillStyle = '#f6d2b3'
    ctx.beginPath()
    ctx.arc(320, 360, 170, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#5c463c'
    ctx.beginPath()
    ctx.ellipse(250, 340, 22, 28, 0, 0, Math.PI * 2)
    ctx.ellipse(390, 340, 22, 28, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(258, 330, 6, 0, Math.PI * 2)
    ctx.arc(398, 330, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#c48972'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(300, 400)
    ctx.quadraticCurveTo(320, 418, 345, 398)
    ctx.stroke()
  } else {
    ctx.fillStyle = '#3b2a24'
    ctx.beginPath()
    ctx.arc(320, 250, 150, Math.PI, 0)
    ctx.fill()
    ctx.fillStyle = '#f0c2a0'
    ctx.beginPath()
    ctx.arc(320, 300, 120, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#f7d7c0'
    ctx.fillRect(230, 400, 180, 160)
    ctx.fillStyle = '#3b2a24'
    ctx.beginPath()
    ctx.ellipse(275, 290, 14, 18, 0, 0, Math.PI * 2)
    ctx.ellipse(365, 290, 14, 18, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#c48b78'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(320, 330, 28, 0.15, Math.PI - 0.15)
    ctx.stroke()
  }
  return canvas.toDataURL('image/png')
}
