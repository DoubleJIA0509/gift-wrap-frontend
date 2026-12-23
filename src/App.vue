
<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useDesignStore } from './stores/design'
import { boxById, recommendPaper } from './lib/boxes'
import { registerCustomPattern } from './lib/patterns'
import { renderSheet, hitTest } from './lib/render'
import { imageMap, watchImages, imageRevision } from './lib/imageCache'
import { api } from './lib/api'
import BoxPreview from './components/BoxPreview.vue'
import StepBox from './components/StepBox.vue'
import StepPaper from './components/StepPaper.vue'
import StepPhoto from './components/StepPhoto.vue'
import StepDecor from './components/StepDecor.vue'
import StepExport from './components/StepExport.vue'

const store = useDesignStore()
const step = ref(0)
const view = ref('box')
const canvas = ref(null)
const revision = ref(0)
const layout = ref(null)
const admin = ref(false)
const adminKey = ref('wrap-admin')
const adminData = ref(null)
const adminError = ref('')
const codeCount = ref(10)
const codeUses = ref(1)
const codeExpiry = ref('')
const codeNote = ref('')
const codesMade = ref([])
const tab = ref('overview')
const status = ref('正在保存…')
const gift = ref(null)
const giftPass = ref('')
const giftReply = ref('')
const giftError = ref('')
const giftOpened = ref(false)
const share = ref(null)

const photoEditorOpen = ref(false)
const editorCanvas = ref(null)

const patternName = ref('新模板')
const patternCategory = ref('plaid')
const patternTheme = ref('birthday')
const patternBase = ref('#fff7f2')
const patternInk = ref('#d88c80')
const patternAccent = ref('#f2c1b3')

const orderCustomer = ref('')
const orderProduct = ref('包装纸设计')
const orderAmount = ref(0)
const orderNote = ref('')

const steps = [
  { name: '盒子', sub: 'BOX' },
  { name: '底纸', sub: 'PAPER' },
  { name: '照片', sub: 'PHOTOS' },
  { name: '装饰', sub: 'DETAILS' },
  { name: '导出', sub: 'EXPORT' }
]

const box = computed(() => {
  const b = store.design.useCustomBox
    ? store.design.customBox
    : boxById(store.design.boxId)

  const paper = recommendPaper(
    Number(b.length),
    Number(b.width),
    Number(b.height)
  )

  return {
    ...b,
    paper: paper.rotated,
    wMm: paper.width * 10,
    hMm: paper.height * 10
  }
})

const selected = computed(() => {
  if (store.selection?.kind !== 'photo') return null

  return store.design.photos.find(
    p => p.id === store.selection.id
  ) || null
})

const wrapModal = ref(false)

function draw() {
  const targets = [
    canvas.value,
    editorCanvas.value
  ].filter(Boolean)

  if (!targets.length) return

  for (const target of targets) {
    const ctx = target.getContext('2d')
    if (!ctx) continue

    const current = renderSheet(
      ctx,
      target.width,
      target.height,
      store.design,
      imageMap(),
      {
        watermark: !store.design.unlocked,
        selectedId: store.selection?.id
      }
    )

    if (target === canvas.value) {
      layout.value = current
    } else if (target === editorCanvas.value && !layout.value) {
      layout.value = current
    }
  }

  revision.value++
}

let drag = null

function getCanvasPoint(event, target) {
  const rect = target.getBoundingClientRect()

  return {
    x: (event.clientX - rect.left) / rect.width * target.width,
    y: (event.clientY - rect.top) / rect.height * target.height
  }
}

function pointerDown(event) {
  const target = event.currentTarget
  const { x, y } = getCanvasPoint(event, target)

  const hit = hitTest(
    x,
    y,
    layout.value,
    store.selection?.id
  )

  if (!hit) {
    store.selection = null
    drag = null
    draw()
    return
  }

  store.selection = {
    kind: hit.kind === 'photo'
      ? 'photo'
      : hit.kind === 'qr'
        ? 'qr'
        : 'decor',
    id: hit.id
  }

  const photo = hit.kind === 'photo'
    ? store.design.photos.find(p => p.id === hit.id)
    : null

  drag = {
    hit,
    pointer: event.pointerId,
    startX: x,
    startY: y,
    startItemX: photo?.x ?? 0,
    startItemY: photo?.y ?? 0,
    startScale: photo?.scale ?? 0.6,
    startRotation: photo?.rotation ?? 0,
    startDistance: photo
      ? Math.max(1, Math.hypot(x - hit.cx, y - hit.cy))
      : 1,
    startAngle: photo
      ? Math.atan2(y - hit.cy, x - hit.cx)
      : 0
  }

  target.setPointerCapture(event.pointerId)
  draw()
}

function pointerMove(event) {
  if (!drag) return

  const target = event.currentTarget
  const { x, y } = getCanvasPoint(event, target)
  const { hit } = drag

  if (hit.kind === 'photo') {
    const photo = store.design.photos.find(
      p => p.id === hit.id
    )

    if (!photo) return

    if (hit.action === 'resize') {
      const distance = Math.max(
        8,
        Math.hypot(x - hit.cx, y - hit.cy)
      )

      const ratio = distance / drag.startDistance

      store.updateItem('photos', hit.id, {
        scale: Math.min(
          3,
          Math.max(0.04, drag.startScale * ratio)
        )
      })

    } else if (hit.action === 'rotate') {
      const angle = Math.atan2(
        y - hit.cy,
        x - hit.cx
      )

      let delta = angle - drag.startAngle

      while (delta > Math.PI) delta -= Math.PI * 2
      while (delta < -Math.PI) delta += Math.PI * 2

      store.updateItem('photos', hit.id, {
        rotation: drag.startRotation + delta
      })

    } else {
      store.updateItem('photos', hit.id, {
        x: Math.min(
          1,
          Math.max(
            0,
            drag.startItemX + (x - drag.startX) / target.width
          )
        ),
        y: Math.min(
          1,
          Math.max(
            0,
            drag.startItemY + (y - drag.startY) / target.height
          )
        )
      })
    }
  } else {
    store.placePointer(
      hit,
      x,
      y,
      target.width,
      target.height,
      layout.value?.tile || 100
    )
  }
}

function pointerUp(event) {
  if (!drag) return

  const target = event?.currentTarget

  if (
    target &&
    target.hasPointerCapture?.(drag.pointer)
  ) {
    target.releasePointerCapture(drag.pointer)
  }

  drag = null
}

function updateSelectedPhoto(patch) {
  if (!selected.value) return

  store.updateItem(
    'photos',
    selected.value.id,
    patch
  )
}

function updatePhotoPosition(axis, value) {
  if (!selected.value) return

  updateSelectedPhoto({
    [axis]: Number(value)
  })
}

function updatePhotoRotation(value) {
  updateSelectedPhoto({
    rotation: Number(value) * Math.PI / 180
  })
}

function updatePhotoBrightness(value) {
  updateSelectedPhoto({
    brightness: Number(value)
  })
}

function updatePhotoContrast(value) {
  updateSelectedPhoto({
    contrast: Number(value)
  })
}

function updatePhotoScale(value) {
  updateSelectedPhoto({
    scale: Number(value)
  })
}

function resetPhotoPosition() {
  if (!selected.value) return

  updateSelectedPhoto({
    x: 0.5,
    y: 0.5,
    scale: 0.62,
    rotation: 0
  })
}

async function onCutoutComplete(id) {
  store.selection = {
    kind: 'photo',
    id
  }

  view.value = 'paper'
  step.value = 2
  photoEditorOpen.value = true

  await nextTick()
  draw()
}

function copyText(value) {
  navigator.clipboard?.writeText(value)
}

function next() {
  step.value = Math.min(4, step.value + 1)
}

function previous() {
  step.value = Math.max(0, step.value - 1)
}

async function loadAdmin() {
  adminError.value = ''

  try {
    adminData.value = await api(
      '/api/admin/overview',
      {
        headers: {
          'x-admin-key': adminKey.value
        }
      }
    )
  } catch (e) {
    adminError.value = e.message
    adminData.value = null
  }
}

async function createPattern() {
  try {
    const d = await api(
      '/api/admin/patterns',
      {
        method: 'POST',
        headers: {
          'x-admin-key': adminKey.value
        },
        body: {
          name: patternName.value,
          category: patternCategory.value,
          theme: patternTheme.value,
          base: patternBase.value,
          ink: patternInk.value,
          accent: patternAccent.value
        }
      }
    )

    registerCustomPattern(d.pattern)
    await loadAdmin()
    tab.value = 'patterns'
  } catch (e) {
    adminError.value = e.message
  }
}

async function createOrder() {
  try {
    await api(
      '/api/admin/orders',
      {
        method: 'POST',
        headers: {
          'x-admin-key': adminKey.value
        },
        body: {
          customer: orderCustomer.value,
          product: orderProduct.value,
          amount: orderAmount.value,
          note: orderNote.value
        }
      }
    )

    orderCustomer.value = ''
    orderNote.value = ''
    await loadAdmin()
  } catch (e) {
    adminError.value = e.message
  }
}

async function createCodes() {
  try {
    const d = await api(
      '/api/admin/codes',
      {
        method: 'POST',
        headers: {
          'x-admin-key': adminKey.value
        },
        body: {
          count: codeCount.value,
          maxUses: codeUses.value,
          expiresAt: codeExpiry.value,
          note: codeNote.value
        }
      }
    )

    codesMade.value = d.codes || []
    await loadAdmin()
  } catch (e) {
    adminError.value = e.message
  }
}

async function openGift() {
  giftError.value = ''

  try {
    const d = await api(
      `/api/gifts/${location.pathname.split('/').pop()}/open`,
      {
        method: 'POST',
        body: {
          passphrase: giftPass.value
        }
      }
    )

    gift.value = d
    giftOpened.value = true
  } catch (e) {
    giftError.value = e.message
  }
}

async function fetchGift() {
  try {
    gift.value = await api(
      `/api/gifts/${location.pathname.split('/').pop()}`
    )
  } catch (e) {
    giftError.value = e.message
  }
}

async function replyGift() {
  try {
    await api(
      `/api/gifts/${gift.value.id}/replies`,
      {
        method: 'POST',
        body: {
          text: giftReply.value
        }
      }
    )

    giftReply.value = ''
    await openGift()
  } catch (e) {
    giftError.value = e.message
  }
}

async function fetchShare() {
  try {
    share.value = await api(
      `/api/shares/${location.pathname.split('/').pop()}`
    )
  } catch (e) {
    giftError.value = e.message
  }
}

const routeKind = location.pathname.startsWith('/gift/')
  ? 'gift'
  : location.pathname.startsWith('/share/')
    ? 'share'
    : 'app'

onMounted(async () => {
  await store.hydrate()

  try {
    const custom = await api('/api/patterns')
    ;(custom.patterns || []).forEach(registerCustomPattern)
  } catch {}

  watchImages(store.design)

  await nextTick()
  draw()

  if (routeKind === 'gift') fetchGift()
  if (routeKind === 'share') fetchShare()
})

watch(
  [
    () => store.design,
    () => store.selection,
    imageRevision
  ],
  () => {
    nextTick(draw)
    status.value = '已自动保存'
  },
  { deep: true }
)

watch(
  [step, view, photoEditorOpen],
  async () => {
    await nextTick()
    draw()
  }
)
</script>

<template>
  <main v-if="routeKind === 'gift'" class="gift-page">
    <div class="gift-glow"></div>
    <section class="gift-card">
      <div class="gift-mark">✦</div>
      <p class="eyebrow">A LITTLE SURPRISE FOR YOU</p>
      <h1>{{ gift?.title || '一份特别的礼物' }}</h1>
      <p v-if="gift?.fromName" class="muted">来自 {{ gift.fromName }}</p>

      <div v-if="gift?.locked" class="notice">
        这份礼物将在 {{ new Date(gift.unlockAt).toLocaleString() }} 开启。
      </div>

      <template v-else-if="!giftOpened">
        <p class="muted">礼物已经准备好了，输入暗号后打开吧。</p>
        <input v-if="gift?.needsPass" v-model="giftPass" placeholder="输入打开暗号">
        <button class="primary-btn" @click="openGift">打开礼物盒</button>
      </template>

      <template v-else>
        <div class="open-box">🎁</div>
        <blockquote>{{ gift.letter }}</blockquote>
        <div v-for="src in gift.images || []" :key="src" class="gift-image">
          <img :src="src">
        </div>
        <audio v-if="gift.audio" :src="gift.audio" controls></audio>
        <div class="reply-box">
          <textarea v-model="giftReply" placeholder="留下一句回复…"></textarea>
          <button @click="replyGift">发送回复</button>
        </div>
        <div v-for="r in gift.replies || []" :key="r.id" class="reply">
          {{ r.author }}：{{ r.text }}
        </div>
      </template>

      <p v-if="giftError" class="error">{{ giftError }}</p>
    </section>
  </main>

  <main v-else-if="routeKind === 'share'" class="gift-page">
    <section class="gift-card">
      <p class="eyebrow">GIFT WRAP PREVIEW</p>
      <h1>{{ share?.title || '包装纸预览' }}</h1>
      <img v-if="share?.image" class="share-image" :src="share.image">
      <p class="muted">这是设计者分享的静态预览。</p>
    </section>
  </main>

  <div v-else class="app-shell">
    <header class="topbar">
      <a class="brand" href="/">
        <span class="brand-icon">礼</span>
        <span>
          <b>礼纸工坊</b>
          <small>GIFT WRAP STUDIO</small>
        </span>
      </a>

      <div class="top-tools">
        <span class="save-indicator">● {{ status }}</span>
        <button class="quiet-btn" @click="admin = !admin; admin && loadAdmin()">
          {{ admin ? '返回设计' : '管理后台' }}
        </button>
        <button class="primary-btn small" @click="wrapModal = true">
          预览包装过程 ↗
        </button>
      </div>
    </header>

    <template v-if="!admin">
      <section class="intro">
        <div>
          <p class="eyebrow">MAKE IT PERSONAL · MAKE IT SPECIAL</p>
          <h1>把心意，包成一份礼物。</h1>
          <p>从一张照片开始，设计独一无二的专属包装纸。</p>
        </div>

        <div class="step-nav">
          <button
            v-for="(s, i) in steps"
            :key="s.name"
            :class="{ active: step === i, done: step > i }"
            @click="step = i"
          >
            <i>{{ step > i ? '✓' : i + 1 }}</i>
            <span>{{ s.name }}<small>{{ s.sub }}</small></span>
          </button>
        </div>
      </section>

      <section class="workbench">
        <div class="preview-column">
          <div class="panel-top">
            <div>
              <p class="eyebrow">LIVE PREVIEW</p>
              <h2>实时预览</h2>
            </div>

            <div class="view-toggle">
              <button :class="{ on: view === 'box' }" @click="view = 'box'">礼盒效果</button>
              <button :class="{ on: view === 'paper' }" @click="view = 'paper'">平铺纸样</button>
            </div>
          </div>

          <div class="preview-stage" :class="{ paper: view === 'paper' }">
            <BoxPreview
              ref="boxPreview"
              v-show="view === 'box'"
              :canvas="canvas"
              :revision="revision"
              :length="box.length"
              :width="box.width"
              :height="box.height"
              :box-style="store.design.boxStyle"
              :show-ribbon="store.design.showRibbon"
              :auto-rotate="store.design.autoRotate"
              :active="view === 'box'"
            />

            <div v-show="view === 'paper'" class="paper-canvas-wrap">
              <canvas
                ref="canvas"
                width="900"
                height="600"
                @pointerdown="pointerDown"
                @pointermove="pointerMove"
                @pointerup="pointerUp"
                @pointercancel="pointerUp"
                @lostpointercapture="pointerUp"
              ></canvas>
            </div>

            <span class="stage-label">
              {{ view === 'box' ? '3D INTERACTIVE MODEL' : 'REPEAT PATTERN SHEET' }}
            </span>
          </div>

          <div class="preview-actions">
            <button @click="store.design.autoRotate = !store.design.autoRotate">
              {{ store.design.autoRotate ? 'Ⅱ 暂停旋转' : '↻ 自动旋转' }}
            </button>
            <button @click="store.design.showRibbon = !store.design.showRibbon">
              {{ store.design.showRibbon ? '隐藏丝带' : '显示丝带' }}
            </button>
            <button @click="$refs.boxPreview?.resetView?.()">重置视角</button>
            <span>{{ box.paper }} · {{ box.wMm }} × {{ box.hMm }} mm</span>
          </div>

          <p class="privacy-line">
            ✦ 图片仅用于本次设计，默认保存在当前浏览器。请确保拥有上传照片的使用权。
          </p>
        </div>

        <aside class="config-column">
          <div class="config-heading">
            <div>
              <p class="eyebrow">STEP 0{{ step + 1 }} / {{ steps[step].sub }}</p>
              <h2>{{ ['选择你的礼盒', '挑选一张底纸', '放入专属照片', '添加一点小心意', '准备好，把心意送出去'][step] }}</h2>
            </div>
            <span class="step-count">0{{ step + 1 }} / 05</span>
          </div>

          <StepBox v-if="step === 0" />
          <StepPaper v-else-if="step === 1" />
          <StepPhoto v-else-if="step === 2" @cutout-complete="onCutoutComplete" />
          <StepDecor v-else-if="step === 3" />
          <StepExport v-else />

          <footer class="panel-footer">
            <button class="outline-btn" :disabled="step === 0" @click="previous">
              ← 上一步
            </button>
            <button v-if="step < 4" class="primary-btn" @click="next">
              下一步：{{ steps[step + 1].name }} →
            </button>
            <button v-else class="primary-btn" @click="wrapModal = true">
              播放包装动画 ↗
            </button>
          </footer>
        </aside>
      </section>
    </template>

    <section v-else class="admin-page">
      <div class="admin-title">
        <p class="eyebrow">STUDIO ADMINISTRATION</p>
        <h1>工作台管理</h1>
        <p>管理兑换码、核销记录、电子礼物与分享预览。</p>
      </div>

      <div class="admin-login">
        <label>
          管理员密钥
          <input v-model="adminKey" type="password" @change="loadAdmin">
        </label>
        <button class="primary-btn" @click="loadAdmin">登录 / 刷新数据</button>
        <small>首次本地运行默认密钥 wrap-admin；上线前请设置环境变量 ADMIN_KEY。</small>
      </div>

      <p v-if="adminError" class="error">{{ adminError }}</p>

      <template v-if="adminData">
        <nav class="admin-tabs">
          <button
            v-for="t in [
              { id: 'overview', name: '概览' },
              { id: 'codes', name: '兑换码' },
              { id: 'redemptions', name: '核销记录' },
              { id: 'gifts', name: '电子礼物' },
              { id: 'shares', name: '分享预览' },
              { id: 'patterns', name: '素材库' },
              { id: 'orders', name: '订单' }
            ]"
            :key="t.id"
            :class="{ on: tab === t.id }"
            @click="tab = t.id"
          >
            {{ t.name }}
          </button>
        </nav>

        <div v-if="tab === 'overview'" class="admin-stats">
          <div><b>{{ adminData.codes.length }}</b><span>兑换码</span></div>
          <div><b>{{ adminData.redemptions.length }}</b><span>核销记录</span></div>
          <div><b>{{ adminData.gifts.length }}</b><span>电子礼物</span></div>
          <div><b>{{ adminData.shares.length }}</b><span>分享预览</span></div>
        </div>

        <div v-if="tab === 'codes'" class="admin-card">
          <h2>批量生成兑换码</h2>
          <div class="admin-form">
            <label>数量<input type="number" min="1" max="100" v-model.number="codeCount"></label>
            <label>每码可用次数<input type="number" min="1" max="1000" v-model.number="codeUses"></label>
            <label>有效期截止<input type="datetime-local" v-model="codeExpiry"></label>
            <label>备注<input v-model="codeNote" placeholder="例如：小红书订单"></label>
          </div>
          <button class="primary-btn" @click="createCodes">生成兑换码</button>
          <div v-for="c in codesMade" :key="c.code" class="table-row">
            <b>{{ c.code }}</b><span>{{ c.maxUses }} 次 · {{ c.expiresAt || '长期有效' }}</span>
            <button @click="copyText(c.code)">复制</button>
          </div>
          <h3>已有兑换码</h3>
          <div v-for="c in adminData.codes" :key="c.code" class="table-row">
            <b>{{ c.code }}</b><span>{{ c.uses }} / {{ c.maxUses }} 次 · {{ c.note }}</span>
            <small>{{ c.expiresAt || '长期有效' }}</small>
          </div>
        </div>

        <div v-if="tab === 'redemptions'" class="admin-card">
          <div v-for="r in adminData.redemptions" :key="r.id" class="table-row">
            <b>{{ r.code }}</b><span>{{ r.designName }}</span>
            <small>{{ new Date(r.at).toLocaleString() }}</small>
          </div>
        </div>

        <div v-if="tab === 'gifts'" class="admin-card">
          <div v-for="g in adminData.gifts" :key="g.id" class="table-row">
            <b>{{ g.title }}</b><span>{{ g.views }} 次访问</span>
            <a :href="`/gift/${g.id}`" target="_blank">打开</a>
          </div>
        </div>

        <div v-if="tab === 'shares'" class="admin-card">
          <div v-for="s in adminData.shares" :key="s.id" class="table-row">
            <b>{{ s.title }}</b><span>{{ new Date(s.createdAt).toLocaleString() }}</span>
            <a :href="`/share/${s.id}`" target="_blank">查看</a>
          </div>
        </div>

        <div v-if="tab === 'patterns'" class="admin-card">
          <h2>新增底纸模板</h2>
          <div class="admin-form">
            <label>模板名称<input v-model="patternName"></label>
            <label>纹样分类
              <select v-model="patternCategory">
                <option value="plaid">格纹</option>
                <option value="vstripe">直条纹</option>
                <option value="dstripe">斜条纹</option>
                <option value="dot">波点</option>
                <option value="diamond">菱格</option>
                <option value="star">星星</option>
                <option value="mixed">混合</option>
              </select>
            </label>
            <label>主题
              <select v-model="patternTheme">
                <option value="birthday">生日</option>
                <option value="anniversary">纪念日</option>
                <option value="christmas">圣诞</option>
                <option value="newyear">新年</option>
              </select>
            </label>
            <label>底色<input type="color" v-model="patternBase"></label>
            <label>主色<input type="color" v-model="patternInk"></label>
            <label>辅色<input type="color" v-model="patternAccent"></label>
          </div>
          <button class="primary-btn" @click="createPattern">保存模板</button>
          <div v-for="p in adminData.patterns" :key="p.id" class="table-row">
            <b>{{ p.name }}</b><span>{{ p.category }} · {{ p.themes?.[0] }}</span>
            <i :style="{ background: p.base, width: '24px', height: '24px', borderRadius: '5px' }"></i>
          </div>
        </div>

        <div v-if="tab === 'orders'" class="admin-card">
          <h2>登记订单</h2>
          <div class="admin-form">
            <label>客户<input v-model="orderCustomer"></label>
            <label>商品<input v-model="orderProduct"></label>
            <label>金额<input type="number" min="0" v-model.number="orderAmount"></label>
            <label>备注<input v-model="orderNote"></label>
          </div>
          <button class="primary-btn" @click="createOrder">登记订单</button>
          <div v-for="o in adminData.orders" :key="o.id" class="table-row">
            <b>{{ o.id }}</b><span>{{ o.customer }} · {{ o.product }}</span>
            <small>¥{{ o.amount }} · {{ o.status }}</small>
          </div>
        </div>
      </template>
    </section>

    <footer class="site-footer">
      <span>礼纸工坊 · 把每一份心意，包成独一无二的礼物。</span>
      <span>DESIGNED WITH LOVE</span>
    </footer>

    <div v-if="photoEditorOpen" class="photo-editor-modal" @click.self="photoEditorOpen = false; drag = null">
      <section class="photo-editor-window">
        <header class="photo-editor-head">
          <div>
            <p class="eyebrow">PHOTO CUTOUT EDITOR</p>
            <h2>调整抠图照片</h2>
            <p>拖动照片移动位置，拖动四角圆点调整大小，拖动上方圆点旋转。</p>
          </div>
          <button class="wrap-close" @click="photoEditorOpen = false; drag = null">×</button>
        </header>

        <div class="photo-editor-canvas">
          <canvas
            ref="editorCanvas"
            width="900"
            height="600"
            @pointerdown="pointerDown"
            @pointermove="pointerMove"
            @pointerup="pointerUp"
            @pointercancel="pointerUp"
            @lostpointercapture="pointerUp"
          ></canvas>
        </div>

        <div class="photo-editor-toolbar">
          <span>可直接在画布上自由调整照片</span>
          <button class="outline-btn" @click="resetPhotoPosition">重置位置</button>
          <button class="primary-btn" @click="photoEditorOpen = false; view = 'paper'; step = 2; drag = null; draw()">
            完成，返回设计
          </button>
        </div>
      </section>
    </div>

    <div v-if="selected && view === 'paper' && step === 2" class="photo-property-panel">
      <h3>画布自由调整</h3>

      <label>
        画布大小：{{ Math.round(selected.scale * 100) }}%
        <input type="range" min="0.04" max="3" step="0.01"
          :value="selected.scale" @input="updatePhotoScale($event.target.value)">
      </label>

      <label>
        画布旋转：{{ Math.round((selected.rotation || 0) * 180 / Math.PI) }}°
        <input type="range" min="0" max="360" step="1"
          :value="((selected.rotation || 0) * 180 / Math.PI % 360 + 360) % 360"
          @input="updatePhotoRotation($event.target.value)">
      </label>

      <label>
        亮度：{{ selected.brightness ?? 100 }}%
        <input type="range" min="0" max="200" step="1"
          :value="selected.brightness ?? 100"
          @input="updatePhotoBrightness($event.target.value)">
      </label>

      <label>
        对比度：{{ selected.contrast ?? 100 }}%
        <input type="range" min="0" max="200" step="1"
          :value="selected.contrast ?? 100"
          @input="updatePhotoContrast($event.target.value)">
      </label>

      <label>
        水平位置：{{ Math.round(selected.x * 100) }}
        <input type="range" min="0" max="1" step="0.001"
          :value="selected.x"
          @input="updatePhotoPosition('x', $event.target.value)">
      </label>

      <label>
        垂直位置：{{ Math.round(selected.y * 100) }}
        <input type="range" min="0" max="1" step="0.001"
          :value="selected.y"
          @input="updatePhotoPosition('y', $event.target.value)">
      </label>

      <button class="outline-btn" @click="resetPhotoPosition">重置位置和大小</button>
    </div>

    <div v-if="wrapModal" class="wrap-modal" @click.self="wrapModal = false">
      <div class="wrap-modal-card">
        <button class="wrap-close" @click="wrapModal = false">×</button>
        <p class="eyebrow">YOUR GIFT IS READY</p>
        <h2>正在为你的礼物穿上专属包装</h2>
        <div class="wrap-stage">
          <div class="wrap-sheet"></div>
          <div class="wrap-present">🎁</div>
          <div class="wrap-bow">🎀</div>
        </div>
        <p>包装纸正在展开、包覆、折叠，专属礼物即将完成。</p>
        <button class="primary-btn" @click="wrapModal = false; step = 4">
          完成，去导出设计
        </button>
      </div>
    </div>
  </div>
</template>
