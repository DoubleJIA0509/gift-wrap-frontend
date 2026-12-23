import { defineStore } from 'pinia'
import { reactive, ref, watch } from 'vue'
import { patternById, patternFromPrompt } from '../lib/patterns'

function nid() {
  return Math.random().toString(36).slice(2, 10)
}

export function defaultDesign() {
  return {
    name: '未命名包装纸',
    boxId: 'm',
    boxStyle: 'classic',
    customBox: { length: 30, width: 20, height: 12 },
    useCustomBox: false,
    patternImage: '',
    patternScale: 100,
    patternId: 'stripe-diagonal',
    baseColor: '#fff7f2',
    inkColor: '#e07a5f',
    accentColor: '#f2c1b3',
    density: 4,
    photos: [],
    decors: [
      {
        id: 'hello',
        type: 'text',
        text: '一份心意',
        color: '#7a3b32',
        font: 'kai',
        size: 0.1,
        x: 0.5,
        y: 0.78,
        rotation: -0.08,
        repeat: true,
        hidden: false,
      },
    ],
    qrs: [],
    showRibbon: true,
    autoRotate: true,
    unlocked: false,
  }
}

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('gift-wrap-studio', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('kv')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function idbGet(key) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readonly')
    const request = tx.objectStore('kv').get(key)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function idbSet(key, value) {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', 'readwrite')
    tx.objectStore('kv').put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export const useDesignStore = defineStore('design', () => {
  const design = reactive(defaultDesign())
  const selection = ref(null)
  let timer = 0
  let ready = false

  async function hydrate() {
    try {
      const saved = await idbGet('design')
      if (saved?.boxId) Object.assign(design, { ...defaultDesign(), ...saved })
    } catch {
      /* 第一次打开没有存档 */
    }
    ready = true
  }

  watch(
    design,
    () => {
      if (!ready) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        idbSet('design', JSON.parse(JSON.stringify(design))).catch(() => {})
      }, 400)
    },
    { deep: true },
  )

  function addPhoto(src, name) {
    design.photos.push({
      id: nid(),
      name: name || '照片',
      src,
      original: src,
      shape: 'full',
      border: 14,
      brightness: 100,
      contrast: 105,
      feather: 0,
      x: 0.5,
      y: 0.42,
      scale: 0.62,
      rotation: 0,
      repeat: true,
      hidden: false,
    })
    selection.value = { kind: 'photo', id: design.photos.at(-1).id }
  }

  function updateItem(list, id, patch) {
    const item = design[list].find((entry) => entry.id === id)
    if (item) Object.assign(item, patch)
  }

  function removeItem(list, id) {
    design[list] = design[list].filter((entry) => entry.id !== id)
    if (selection.value?.id === id) selection.value = null
  }

  function moveItem(list, id, dir) {
    const items = design[list]
    const index = items.findIndex((entry) => entry.id === id)
    const next = index + dir
    if (index < 0 || next < 0 || next >= items.length) return
    const [item] = items.splice(index, 1)
    items.splice(next, 0, item)
  }

  function spreadPhotos() {
    const visible = design.photos.filter((photo) => !photo.hidden)
    const columns = Math.max(1, Math.ceil(Math.sqrt(visible.length || 1)))
    const rows = Math.ceil((visible.length || 1) / columns)
    visible.forEach((photo, index) => {
      photo.x = ((index % columns) + 1) / (columns + 1)
      photo.y = (Math.floor(index / columns) + 1) / (rows + 1)
      photo.scale = Math.min(0.7, 1.15 / columns)
    })
  }

  function applyPattern(id) {
    const pattern = patternById(id)
    design.patternId = pattern.id
    design.baseColor = pattern.base
    design.inkColor = pattern.ink
    design.accentColor = pattern.accent
  }

  function applyPreset(preset) {
    applyPattern(preset.patternId)
    const text = design.decors.find((item) => item.type === 'text')
    if (text) text.text = preset.text
    else {
      design.decors.push({
        id: nid(),
        type: 'text',
        text: preset.text,
        color: design.inkColor,
        font: 'kai',
        size: 0.1,
        x: 0.5,
        y: 0.78,
        rotation: -0.08,
        repeat: true,
        hidden: false,
      })
    }
  }

  function applyPrompt(text) {
    applyPreset(patternFromPrompt(text))
  }

  function addText() {
    design.decors.push({
      id: nid(),
      type: 'text',
      text: '生日快乐',
      color: design.inkColor,
      font: 'kai',
      size: 0.1,
      x: 0.5,
      y: 0.5,
      rotation: 0,
      repeat: true,
      hidden: false,
    })
    selection.value = { kind: 'decor', id: design.decors.at(-1).id }
  }

  function addSticker(kind) {
    design.decors.push({
      id: nid(),
      type: 'sticker',
      kind,
      color: design.inkColor,
      scale: 0.18,
      x: 0.28 + Math.random() * 0.44,
      y: 0.28 + Math.random() * 0.44,
      rotation: 0,
      repeat: true,
      hidden: false,
    })
    selection.value = { kind: 'decor', id: design.decors.at(-1).id }
  }

  function addQr(payload) {
    design.qrs.push({
      id: nid(),
      ...payload,
      x: Math.max(0.18, 0.8 - design.qrs.length * 0.22),
      y: 0.22,
      size: 0.13,
      hidden: false,
    })
    selection.value = { kind: 'qr', id: design.qrs.at(-1).id }
  }

  function resetDesign() {
    Object.assign(design, defaultDesign())
    selection.value = null
  }

  function placePointer(hit, x, y, width, height, tile) {
    const list = hit.kind === 'photo' ? 'photos' : hit.kind === 'qr' ? 'qrs' : 'decors'
    const item = design[list].find((entry) => entry.id === hit.id)
    if (!item) return
    if (hit.space === 'cell') {
      item.x = Math.min(0.94, Math.max(0.06, (x % tile) / tile))
      item.y = Math.min(0.94, Math.max(0.06, (y % tile) / tile))
    } else {
      item.x = Math.min(0.94, Math.max(0.06, x / width))
      item.y = Math.min(0.94, Math.max(0.06, y / height))
    }
  }

  return {
    design,
    selection,
    hydrate,
    addPhoto,
    updateItem,
    removeItem,
    moveItem,
    spreadPhotos,
    applyPattern,
    applyPreset,
    applyPrompt,
    addText,
    addSticker,
    addQr,
    resetDesign,
    placePointer,
  }
})
