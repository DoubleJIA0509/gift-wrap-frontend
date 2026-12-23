<script setup>
import { ref, watch } from 'vue'

const props = defineProps({ photo: { type: Object, required: true } })
const emit = defineEmits(['save', 'close'])
const subjectX = ref(props.photo.subjectX ?? 0.5)
const subjectY = ref(props.photo.subjectY ?? 0.5)
const subjectScale = ref(props.photo.subjectScale ?? 1)
const circleRef = ref(null)
let dragging = false
let lastX = 0
let lastY = 0

watch(() => props.photo.id, () => {
  subjectX.value = props.photo.subjectX ?? 0.5
  subjectY.value = props.photo.subjectY ?? 0.5
  subjectScale.value = props.photo.subjectScale ?? 1
})

function pointerDown(event) {
  dragging = true
  lastX = event.clientX
  lastY = event.clientY
  event.currentTarget.setPointerCapture(event.pointerId)
}
function pointerMove(event) {
  if (!dragging || !circleRef.value) return
  const rect = circleRef.value.getBoundingClientRect()
  subjectX.value = Math.min(1.5, Math.max(-0.5, subjectX.value + (event.clientX - lastX) / rect.width))
  subjectY.value = Math.min(1.5, Math.max(-0.5, subjectY.value + (event.clientY - lastY) / rect.height))
  lastX = event.clientX
  lastY = event.clientY
}
function pointerUp() { dragging = false }
function reset() {
  subjectX.value = 0.5
  subjectY.value = 0.5
  subjectScale.value = 1
}
function save() {
  emit('save', { subjectX: subjectX.value, subjectY: subjectY.value, subjectScale: subjectScale.value })
}
</script>

<template>
  <div class="subject-editor" @click.self="emit('close')">
    <section class="subject-editor-window">
      <header>
        <div><h2>调整抠图主体</h2><p>拖动主体调整位置，使用滑块调整大小。圆形外的透明原图会完整保留。</p></div>
        <button type="button" aria-label="关闭" @click="emit('close')">×</button>
      </header>
      <div class="subject-editor-stage">
        <div
          ref="circleRef" class="subject-editor-circle"
          @pointerdown="pointerDown" @pointermove="pointerMove"
          @pointerup="pointerUp" @pointercancel="pointerUp"
          @lostpointercapture="pointerUp"
        >
          <img :src="photo.cutoutSrc" alt="抠图主体" draggable="false" :style="{
            left: `${subjectX * 100}%`, top: `${subjectY * 100}%`,
            transform: `translate(-50%, -50%) scale(${subjectScale})`
          }">
        </div>
      </div>
      <div class="subject-editor-controls">
        <label>主体大小：{{ Math.round(subjectScale * 100) }}%
          <input v-model.number="subjectScale" type="range" min="0.2" max="3" step="0.05">
        </label>
        <button type="button" @click="reset">重置位置和大小</button>
      </div>
      <footer><button type="button" @click="emit('close')">取消</button><button type="button" class="confirm" @click="save">确定</button></footer>
    </section>
  </div>
</template>

<style scoped>
.subject-editor{position:fixed;inset:0;z-index:300;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.66)}
.subject-editor-window{width:min(680px,95vw);max-height:95vh;overflow:auto;padding:22px;border-radius:16px;background:#fffaf5;box-shadow:0 20px 70px #0004}
.subject-editor-window header,.subject-editor-window footer{display:flex;align-items:center;justify-content:space-between;gap:12px}
.subject-editor-window h2{margin:0 0 6px;font-size:20px}.subject-editor-window header p{margin:0;color:#8d8177;font-size:13px}
.subject-editor-stage{width:min(440px,100%);aspect-ratio:1;margin:20px auto;display:grid;place-items:center;background-color:#eee9e3;background-image:linear-gradient(45deg,#ddd 25%,transparent 25%),linear-gradient(-45deg,#ddd 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#ddd 75%),linear-gradient(-45deg,transparent 75%,#ddd 75%);background-size:20px 20px}
.subject-editor-circle{width:75%;height:75%;position:relative;overflow:hidden;border:2px solid #a87955;border-radius:50%;cursor:grab;touch-action:none;background:transparent}
.subject-editor-circle:active{cursor:grabbing}.subject-editor-circle img{position:absolute;width:100%;height:100%;max-width:none;object-fit:contain;pointer-events:none;user-select:none}
.subject-editor-controls{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:12px 0 20px}
.subject-editor-controls label{flex:1;min-width:180px;font-size:13px}.subject-editor-controls input{display:block;width:100%;margin-top:10px}
.subject-editor-window footer{justify-content:flex-end}.subject-editor-window button{padding:9px 16px;border:1px solid #dfd2c6;border-radius:8px;background:white;cursor:pointer}.subject-editor-window button.confirm{color:white;background:#a87955;border-color:#a87955}
</style>
