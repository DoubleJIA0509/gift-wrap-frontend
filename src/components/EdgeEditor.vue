<script setup>
import { onMounted, ref } from 'vue'

const props = defineProps({
  current: { type: String, required: true },
  original: { type: String, required: true },
})
const emit = defineEmits(['save', 'close'])
const canvasRef = ref(null)
const tool = ref('erase')
const size = ref(28)
let ctx
let sourceImage
let drawing = false
const history = []

function snapshot() {
  history.push(ctx.getImageData(0, 0, canvasRef.value.width, canvasRef.value.height))
  if (history.length > 12) history.shift()
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function paint(event) {
  const rect = canvasRef.value.getBoundingClientRect()
  const x = ((event.clientX - rect.left) / rect.width) * canvasRef.value.width
  const y = ((event.clientY - rect.top) / rect.height) * canvasRef.value.height
  ctx.save()
  if (tool.value === 'erase') {
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.arc(x, y, size.value, 0, Math.PI * 2)
    ctx.fill()
  } else if (sourceImage) {
    ctx.beginPath()
    ctx.arc(x, y, size.value, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(sourceImage, 0, 0, canvasRef.value.width, canvasRef.value.height)
  }
  ctx.restore()
}

function down(event) {
  drawing = true
  snapshot()
  paint(event)
}
function move(event) {
  if (drawing) paint(event)
}
function up() {
  drawing = false
}
function undo() {
  const last = history.pop()
  if (last) ctx.putImageData(last, 0, 0)
}
function save() {
  emit('save', canvasRef.value.toDataURL('image/png'))
}

onMounted(async () => {
  const [currentImage, originalImage] = await Promise.all([loadImage(props.current), loadImage(props.original)])
  sourceImage = originalImage
  const max = 720
  const scale = Math.min(1, max / Math.max(currentImage.width, currentImage.height))
  canvasRef.value.width = Math.round(currentImage.width * scale)
  canvasRef.value.height = Math.round(currentImage.height * scale)
  ctx = canvasRef.value.getContext('2d')
  ctx.drawImage(currentImage, 0, 0, canvasRef.value.width, canvasRef.value.height)
})
</script>

<template>
  <div class="modal-back" @click.self="emit('close')">
    <section class="modal-card">
      <header>
        <h3>修边缘</h3>
        <button type="button" @click="emit('close')">关闭</button>
      </header>
      <p>橡皮擦去掉多余背景，补回从原图恢复主体。</p>
      <div class="row">
        <button type="button" :class="{ on: tool === 'erase' }" @click="tool = 'erase'">橡皮擦</button>
        <button type="button" :class="{ on: tool === 'restore' }" @click="tool = 'restore'">补回</button>
        <label>笔刷 <input v-model.number="size" type="range" min="8" max="70" /></label>
        <button type="button" @click="undo">撤销</button>
      </div>
      <canvas
        ref="canvasRef"
        class="edge-canvas"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="up"
        @pointerleave="up"
      ></canvas>
      <button type="button" class="primary" @click="save">用这张贴纸</button>
    </section>
  </div>
</template>
