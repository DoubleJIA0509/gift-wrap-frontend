<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const props = defineProps({
  canvas: { type: Object, default: null },
  revision: { type: Number, default: 0 },
  imageUrl: { type: String, default: '' },
  length: { type: Number, default: 30 },
  width: { type: Number, default: 20 },
  height: { type: Number, default: 12 },
  boxStyle: { type: String, default: 'classic' },
  showRibbon: { type: Boolean, default: true },
  autoRotate: { type: Boolean, default: true },
  active: { type: Boolean, default: true },
})

const host = ref(null)
const stage = ref(null)
let renderer
let scene
let camera
let controls
let boxGroup
let ribbon
let frame = 0
let texture
let resizeObserver

function fit(length, width, height) {
  const max = Math.max(length, width, height)
  const scale = 1.65 / max
  return { w: length * scale, h: height * scale, d: width * scale }
}

function rebuild() {
  if (boxGroup) {
    scene.remove(boxGroup)
    boxGroup.traverse((obj) => obj.geometry?.dispose())
  }
  const { w, h, d } = fit(props.length, props.width, props.height)
  boxGroup = new THREE.Group()
  const paper = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.78, metalness: 0.02 })
  let bodyGeometry = new THREE.BoxGeometry(w, h * 0.72, d)
  if (props.boxStyle === 'round') bodyGeometry = new THREE.CylinderGeometry(Math.max(w,d)*0.5, Math.max(w,d)*0.5, h*0.72, 64)
  if (props.boxStyle === 'pillow') bodyGeometry = new THREE.BoxGeometry(w, h*0.72, d)
  const body = new THREE.Mesh(bodyGeometry, paper)
  body.position.y = h * 0.36
  const lidGeometry = props.boxStyle === 'round' ? new THREE.CylinderGeometry(Math.max(w,d)*0.51,Math.max(w,d)*0.51,h*0.2,64) : new THREE.BoxGeometry(w + 0.06, h * 0.2, d + 0.06)
  const lid = new THREE.Mesh(lidGeometry, paper)
  lid.position.y = h * 0.82
  if (props.boxStyle === 'drawer') lid.position.z = d*0.12
  boxGroup.add(body, lid)
  ribbon = new THREE.Group()
  const cloth = new THREE.MeshStandardMaterial({ color: 0x9a2f3a, roughness: 0.42 })
  const vertical = new THREE.Mesh(new THREE.BoxGeometry(w * 0.08, h + 0.08, d + 0.08), cloth)
  const horizontal = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h * 0.1, d + 0.08), cloth)
  horizontal.position.y = h * 0.55
  const bow = new THREE.Mesh(new THREE.SphereGeometry(w * 0.07, 24, 16), cloth)
  bow.position.y = h * 0.98
  bow.scale.y = 0.7
  const loopL = new THREE.Mesh(new THREE.TorusGeometry(w * 0.07, w * 0.02, 12, 24, Math.PI), cloth)
  loopL.position.set(-w * 0.07, h * 1.02, 0)
  loopL.rotation.z = Math.PI / 2
  const loopR = loopL.clone()
  loopR.position.x = w * 0.07
  ribbon.add(vertical, horizontal, bow, loopL, loopR)
  ribbon.visible = props.showRibbon
  boxGroup.add(ribbon)
  scene.add(boxGroup)
}

function applyCanvas() {
  if (!texture || !props.canvas) return
  texture.image = props.canvas
  texture.needsUpdate = true
}

function applyImage(url) {
  if (!url || !texture) return
  const img = new Image()
  img.onload = () => {
    texture.image = img
    texture.needsUpdate = true
  }
  img.src = url
}

function resize() {
  if (!renderer || !host.value) return
  const width = host.value.clientWidth || 1
  const height = host.value.clientHeight || 1
  renderer.setSize(width, height, false)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
}

function resetView() {
  camera.position.set(2.35, 1.7, 2.55)
  controls.target.set(0, 0.55, 0)
  controls.update()
}

function animate() {
  frame = requestAnimationFrame(animate)
  controls.autoRotate = props.autoRotate
  controls.update()
  renderer.render(scene, camera)
}

onMounted(() => {
  scene = new THREE.Scene()
  scene.background = new THREE.Color('#efe8dc')
  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50)
  renderer = new THREE.WebGLRenderer({ antialias: true, canvas: stage.value })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  texture = new THREE.CanvasTexture(props.canvas || document.createElement('canvas'))
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  scene.add(new THREE.AmbientLight(0xffffff, 1.15))
  const key = new THREE.DirectionalLight(0xffffff, 1.6)
  key.position.set(3, 5, 4)
  scene.add(key)
  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.autoRotateSpeed = 1.1
  controls.maxPolarAngle = Math.PI * 0.92
  rebuild()
  resetView()
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(host.value)
  resize()
  if (props.imageUrl) applyImage(props.imageUrl)
  animate()
})

watch(() => props.revision, applyCanvas)
watch(() => props.imageUrl, applyImage)
watch(() => [props.length, props.width, props.height, props.boxStyle], rebuild)
watch(() => props.showRibbon, (value) => {
  if (ribbon) ribbon.visible = value
})
watch(() => props.active, (value) => {
  if (value) requestAnimationFrame(resize)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  controls?.dispose()
  texture?.dispose()
  renderer?.dispose()
})

defineExpose({ resetView })
</script>

<template>
  <div ref="host" class="gl-host">
    <canvas ref="stage"></canvas>
  </div>
</template>
