<script setup>
import { ref } from 'vue'
import { useDesignStore } from '../stores/design'
import { api } from '../lib/api'
import { exportPdf, exportPng, exportWallpaper } from '../lib/exportFile'
import { imageMap } from '../lib/imageCache'
const store=useDesignStore(), code=ref(''), message=ref(''), busy=ref(false), dpi=ref(300), sharing=ref(false), shareUrl=ref(''), error=ref('')
async function redeem(){message.value='';try{await api('/api/redeem',{method:'POST',body:{code:code.value,designName:store.design.name}});store.design.unlocked=true;message.value='兑换成功，已解锁无水印高清导出。'}catch(e){message.value=e.message}}
async function run(kind){if(!store.design.unlocked){message.value='请先输入有效兑换码';return}busy.value=true;error.value='';try{if(kind==='pdf')await exportPdf(store.design,imageMap(),dpi.value);if(kind==='png')await exportPng(store.design,imageMap(),dpi.value);if(kind==='wall')await exportWallpaper(store.design,imageMap())}catch(e){error.value=e.message||'导出失败'}finally{busy.value=false}}
function copyText(value){navigator.clipboard?.writeText(value)}
async function share(){sharing.value=true;error.value='';try{const c=document.createElement('canvas');c.width=900;c.height=650;const {renderToCanvas}=await import('../lib/render');const out=renderToCanvas(store.design,imageMap(),900,600,{watermark:true}).canvas;const r=await api('/api/shares',{method:'POST',body:{title:store.design.name,box:store.design.boxId,image:out.toDataURL('image/jpeg',.8)}});shareUrl.value=new URL(r.url,location.origin).href}catch(e){error.value=e.message}finally{sharing.value=false}}
</script>
<template>
<div class="stack"><p class="lead">免费预览带有水印；兑换码核销后解锁无水印印刷文件、高清 PNG 和手机壁纸。</p>
 <section class="subcard"><h3>当前设计摘要</h3><div class="summary-grid"><div><small>礼盒规格</small><b>{{store.design.boxId.toUpperCase()}}</b></div><div><small>底纸模板</small><b>{{store.design.patternId}}</b></div><div><small>照片素材</small><b>{{store.design.photos.length}} 张</b></div><div><small>装饰图层</small><b>{{store.design.decors.length+store.design.qrs.length}} 个</b></div></div></section>
 <section class="subcard redeem"><h3>兑换码解锁</h3><div class="inline-fields"><input v-model="code" placeholder="输入兑换码，如 WRAP-DEMO-0001"><button class="primary-btn" @click="redeem">验证并解锁</button></div><p :class="store.design.unlocked?'success-text':'muted'">{{store.design.unlocked?'已解锁高清导出':message||'演示兑换码：WRAP-DEMO-0001'}}</p><label>导出分辨率 <select v-model.number="dpi"><option :value="150">150 DPI（快速）</option><option :value="240">240 DPI</option><option :value="300">300 DPI（印刷建议）</option></select></label></section>
 <div class="export-cards"><button :disabled="!store.design.unlocked||busy" @click="run('pdf')"><span>▤</span><b>印刷 PDF</b><small>3mm 出血 / 裁切线 / 打印说明</small></button><button :disabled="!store.design.unlocked||busy" @click="run('png')"><span>▧</span><b>高清 PNG</b><small>{{dpi}} DPI 包装纸图案</small></button><button :disabled="!store.design.unlocked||busy" @click="run('wall')"><span>▣</span><b>手机壁纸</b><small>1080 × 1920</small></button></div>
 <p v-if="busy" class="muted">正在生成文件，请稍候…</p><p v-if="message" class="muted">{{message}}</p><p v-if="error" class="error">{{error}}</p>
 <section class="subcard"><h3>分享 3D 预览</h3><p class="muted">生成可分享的静态预览链接，方便朋友先看设计效果。</p><button class="soft-btn" :disabled="sharing" @click="share">{{sharing?'生成中…':'生成分享链接'}}</button><p v-if="shareUrl"><a :href="shareUrl" target="_blank">{{shareUrl}}</a> <button @click="copyText(shareUrl)">复制</button></p></section>
 <div class="notice"><b>打印说明</b><p>交给打印店：按实际尺寸 100% 输出，不要“适合页面”；确认纸张克重、色彩模式和裁切尺寸。家用打印机若无法容纳整张纸，请选择更小规格。二维码在印刷前请用手机实扫确认。</p><p>300 DPI 是设计目标，浏览器端为避免内存溢出可能自动降低分辨率；批量商用建议部署服务端高精度合成与色彩管理。</p></div>
</div>
</template>
