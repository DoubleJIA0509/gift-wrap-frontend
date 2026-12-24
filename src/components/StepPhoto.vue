<script setup>
import { computed, ref } from 'vue'
import { useDesignStore } from '../stores/design'
import EdgeEditor from './EdgeEditor.vue'
import PhotoCutoutEditor from './PhotoCutoutEditor.vue'
import { makeSample } from '../lib/samples'
import { removeBackground } from '@imgly/background-removal'

const emit = defineEmits(['cutout-complete'])

const cutoutMode = ref('fast')
const store = useDesignStore()
const files = ref(null)
const editing = ref(null)
const subjectEditing = ref(null)
const busy = ref(false)
const busyText = ref('抠图处理中…')
const error = ref('')

const selected = computed(() =>
  store.selection?.kind === 'photo'
    ? store.design.photos.find(p => p.id === store.selection.id)
    : null
)

function addFiles(event) {
  error.value = ''
  ;[...(event.target.files || [])].forEach(file => {
    if (!file.type.startsWith('image/')) return
    if (file.size > 12 * 1024 * 1024) {
      error.value = `${file.name} 超过 12MB`
      return
    }
    const reader = new FileReader()
    reader.onload = () => store.addPhoto(reader.result, file.name)
    reader.readAsDataURL(file)
  })
  event.target.value = ''
}

function edit(p) {
  editing.value = p
}

function openSubjectEditor(p) {
  if (!p.cutoutSrc) {
    error.value = '请先点击 AI 抠图，生成透明背景主体。'
    return
  }
  subjectEditing.value = p
}

function saveSubjectEdit(settings) {
  if (!subjectEditing.value) return
  store.updateItem('photos', subjectEditing.value.id, {
    subjectX: settings.subjectX,
    subjectY: settings.subjectY,
    subjectScale: settings.subjectScale
  })
  subjectEditing.value = null
}

function saveEdge(src) {
  if (editing.value) {
    store.updateItem('photos', editing.value.id, {
      src,
      cutoutSrc: '',
      shape: 'full'
    })
    editing.value = null
  }
}

function spread() {
  store.spreadPhotos()
}

function addSample(kind) {
  store.addPhoto(
    makeSample(kind),
    kind === 'cat' ? '示例宠物头像.png' : '示例人物头像.png'
  )
}

async function autoCutout(p) {
  busy.value = true
  error.value = ''
  busyText.value = '正在准备抠图模型…'

  try {
    const sourceBlob = await (await fetch(p.src)).blob()

    const resultBlob = await removeBackground(sourceBlob, {
      output: {
        format: 'image/png'
      },
      progress: (key, current, total) => {
        if (!total) return
        const percent = Math.round((current / total) * 100)
        if (key?.includes('fetch')) {
          busyText.value = `首次加载抠图模型 ${percent}%…`
        } else {
          busyText.value = `正在抠图 ${percent}%…`
        }
      }
    })

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('读取抠图结果失败'))
      reader.readAsDataURL(resultBlob)
    })

    store.updateItem('photos', p.id, {
      src: dataUrl,
      cutoutSrc: dataUrl,
      original: p.original || p.src,
      shape: 'full',
      repeat: false,
      hidden: false,
      subjectX: 0.5,
      subjectY: 0.5,
      subjectScale: 1
    })

    store.selection = { kind: 'photo', id: p.id }
    emit('cutout-complete', p.id)
  } catch (e) {
    console.error(e)
    error.value = '抠图失败：' + (e?.message || '请检查网络后重试')
  } finally {
    busy.value = false
    busyText.value = '抠图处理中…'
  }
}

function uploadTemplate(e) {
  const f = e.target.files?.[0]
  if (!f) return
  if (!f.type.startsWith('image/')) return alert('请选择图片模板')
  const r = new FileReader()
  r.onload = () => store.addPhoto(r.result, `模板-${f.name}`)
  r.readAsDataURL(f)
  e.target.value = ''
}
</script>

<template>
  <div class="stack">
    <p class="lead">
      上传一张或多张照片，AI 抠图后可单独调整主体；主体编辑与包装纸上的摆放位置、大小和旋转互不影响。
    </p>

    <label class="upload-card">
      <input
        ref="files"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        @change="addFiles"
      >
      <span class="upload-plus">＋</span>
      <b>选择照片上传</b>
      <small>JPG / PNG / WEBP · 单张最大 12MB</small>
    </label>

    <div class="subcard">
      <h3>照片模板库</h3>
      <p class="muted">
        上传喜欢的拼贴/边框模板，点击“使用模板”即可加入设计纸样，再调整位置和大小。
      </p>
      <label class="upload-card">
        <input type="file" accept="image/*" @change="uploadTemplate">
        <span class="upload-plus">＋</span>
        <b>上传自己的模板</b>
        <small>透明 PNG 模板效果最佳</small>
      </label>
      <div class="template-presets">
        <button @click="store.addSticker('heart')">爱心装饰模板</button>
        <button @click="store.addSticker('star')">星星装饰模板</button>
        <button @click="store.addSticker('flower')">花边装饰模板</button>
      </div>
    </div>

    <div class="sample-actions">
      <span>先体验：</span>
      <button class="soft-btn" @click="addSample('cat')">添加示例宠物</button>
      <button class="soft-btn" @click="addSample('person')">添加示例人物</button>
    </div>

    <p v-if="error" class="error">{{ error }}</p>

    <div v-if="store.design.photos.length" class="toolbar">
      <button class="soft-btn" @click="spread">自动均匀排布</button>
      <span>{{ store.design.photos.length }} 张照片</span>
    </div>

    <label class="field">
      抠图方式
      <select v-model="cutoutMode">
        <option value="fast">浏览器本地 AI 抠图（推荐）</option>
      </select>
      <small class="muted">
        首次点击会自动下载模型并缓存，之后抠图会快很多；不需要服务器，也不需要你电脑开机。
      </small>
    </label>

    <div
      v-for="p in store.design.photos"
      :key="p.id"
      class="photo-card"
      :class="{ chosen: store.selection?.id === p.id }"
    >
      <div class="photo-thumb" @click="store.selection = { kind: 'photo', id: p.id }">
        <img
          :src="p.cutoutSrc || p.src"
          :alt="p.name"
          :class="{ 'subject-thumb-image': !!p.cutoutSrc }"
          :style="p.cutoutSrc ? {
            left: `${(p.subjectX ?? 0.5) * 100}%`,
            top: `${(p.subjectY ?? 0.5) * 100}%`,
            transform: `translate(-50%, -50%) scale(${p.subjectScale ?? 1})`
          } : {}"
        >
      </div>

      <div class="photo-meta">
        <b>{{ p.name }}</b>
        <small>{{ p.hidden ? '已隐藏' : '显示中' }}</small>
        <div class="photo-actions">
          <button @click="openSubjectEditor(p)">编辑主体</button>
          <button @click="p.hidden = !p.hidden">{{ p.hidden ? '显示' : '隐藏' }}</button>
          <button @click="edit(p)">修边</button>
          <button :disabled="busy" @click="autoCutout(p)">
            {{ busy ? busyText : 'AI 抠图' }}
          </button>
          <button @click="store.removeItem('photos', p.id)">删除</button>
        </div>
      </div>
    </div>

    <div v-if="selected" class="editor-controls">
      <h3>画布摆放参数</h3>
      <p class="muted">
        这些参数只控制主体在包装纸上的摆放，不会改变弹窗中保存的主体裁切位置和大小。
        也可以直接在左侧平铺纸样画布上拖动主体、拖动角点缩放、拖动上方圆点旋转。
      </p>

      <label>
        贴纸形状
        <select v-model="selected.shape">
          <option value="full">完整照片</option>
          <option value="circle">圆形头像</option>
          <option value="heart">爱心形</option>
          <option value="oval">椭圆形</option>
          <option value="scallop">花边形</option>
        </select>
      </label>

      <label>
        白边宽度 {{ selected.border }}
        <input v-model.number="selected.border" type="range" min="0" max="36">
      </label>

      <label>
        画布大小 {{ Math.round(selected.scale * 100) }}%
        <input v-model.number="selected.scale" type="range" min=".08" max="1.8" step=".02">
      </label>

      <label>
        画布旋转 {{ Math.round(((selected.rotation * 180 / Math.PI) % 360 + 360) % 360) }}°
        <input v-model.number="selected.rotation" type="range" min="0" max="6.283185" step=".017453">
      </label>

      <label>
        亮度 {{ selected.brightness }}%
        <input v-model.number="selected.brightness" type="range" min="50" max="150">
      </label>

      <label>
        对比度 {{ selected.contrast }}%
        <input v-model.number="selected.contrast" type="range" min="50" max="160">
      </label>

      <label>
        排布方式
        <select v-model="selected.repeat">
          <option :value="true">四方连续重复</option>
          <option :value="false">单张自由摆放</option>
        </select>
      </label>

      <label>
        水平位置 {{ Math.round(selected.x * 100) }}%
        <input v-model.number="selected.x" type="range" min=".02" max=".98" step=".01">
      </label>

      <label>
        垂直位置 {{ Math.round(selected.y * 100) }}%
        <input v-model.number="selected.y" type="range" min=".02" max=".98" step=".01">
      </label>

      <label>
        边缘柔化 {{ selected.feather }}
        <input v-model.number="selected.feather" type="range" min="0" max="24">
      </label>
    </div>

    <EdgeEditor
      v-if="editing"
      :current="editing.src"
      :original="editing.original"
      @save="saveEdge"
      @close="editing = null"
    />

    <PhotoCutoutEditor
      v-if="subjectEditing"
      :photo="subjectEditing"
      @save="saveSubjectEdit"
      @close="subjectEditing = null"
    />
  </div>
</template>