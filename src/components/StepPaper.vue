<script setup>
import { computed, ref } from 'vue'
import { CATEGORIES, PATTERNS, PRESETS, THEMES } from '../lib/patterns'
import { useDesignStore } from '../stores/design'
const store=useDesignStore(),category=ref('all'),theme=ref('all'),prompt=ref(''),showAll=ref(false)
function uploadPattern(e){const f=e.target.files?.[0];if(!f)return;if(!f.type.startsWith('image/'))return alert('请选择图片文件');if(f.size>10*1024*1024)return alert('底纹图片不能超过 10MB');const r=new FileReader();r.onload=()=>{store.design.patternImage=String(r.result||'')};r.readAsDataURL(f);e.target.value=''}
const visible=computed(()=>{const list=PATTERNS.filter(p=>(category.value==='all'||p.category===category.value)&&(theme.value==='all'||p.themes.includes(theme.value)));return showAll.value?list:list.slice(0,8)})
function previewStyle(p){const ink=p.ink;const motifs={plaid:`linear-gradient(${ink}88 1px,transparent 1px),linear-gradient(90deg,${ink}88 1px,transparent 1px)`,vstripe:`repeating-linear-gradient(90deg,${ink} 0 4px,transparent 4px 15px)`,dstripe:`repeating-linear-gradient(45deg,${ink} 0 3px,transparent 3px 13px)`,dot:`radial-gradient(${ink} 2px,transparent 2.5px)`,diamond:`repeating-linear-gradient(45deg,transparent 0 10px,${ink}88 11px 12px),repeating-linear-gradient(-45deg,transparent 0 10px,${ink}88 11px 12px)`,star:`radial-gradient(${ink} 1.5px,transparent 2px)`,sprinkle:`repeating-linear-gradient(35deg,transparent 0 10px,${ink} 11px 13px)`,bow:`radial-gradient(ellipse at 50% 50%,${ink} 0 5px,transparent 6px)`,mixed:`repeating-linear-gradient(45deg,${ink}55 0 2px,transparent 2px 14px)`};return {backgroundColor:p.base,backgroundImage:motifs[p.category]||motifs.mixed,backgroundSize:p.category==='dot'||p.category==='star'?'18px 18px':'22px 22px'}}
</script>
<template>
<div class="stack"><p class="lead">从程序绘制的四方连续纹样中选择底纸。点击即可同步更新纸样与 3D 礼盒贴图，也可一键套用节日主题。</p>
 <div class="filter-block"><b>纹样分类</b><div class="chips"><button v-for="c in CATEGORIES" :key="c.id" :class="{on:category===c.id}" @click="category=c.id;showAll=false">{{c.name}}</button></div></div>
 <div class="filter-block"><b>主题</b><div class="chips"><button v-for="t in THEMES" :key="t.id" :class="{on:theme===t.id}" @click="theme=t.id;showAll=false">{{t.name}}</button></div></div>
 <div class="pattern-grid"><button v-for="p in visible" :key="p.id" class="pattern" :class="{on:store.design.patternId===p.id}" @click="store.applyPattern(p.id)"><i :style="previewStyle(p)"><span>{{p.name}}</span></i><small>{{p.name}}</small></button></div>
 <button class="soft-btn" @click="showAll=!showAll">{{showAll?'收起模板':'展开其余底纸 ↓'}}</button>
 <div class="subcard"><h3>主题套装 · 一键应用</h3><div class="preset-grid"><button v-for="p in PRESETS" :key="p.id" @click="store.applyPreset(p)"><b>{{p.name}}</b><small>{{p.text}}</small></button></div></div>
 <label class="field">用一句话选择主题<span class="inline-fields"><input v-model="prompt" placeholder="例如：圣诞红绿、宠物生日"><button class="primary-btn" @click="store.applyPrompt(prompt)">应用灵感</button></span></label>
 <div class="subcard"><h3>自定义底纸</h3><label class="upload-card pattern-upload"><input type="file" accept="image/*" @change="uploadPattern"><span class="upload-plus">＋</span><b>上传自己的底纹图片</b><small>JPG / PNG / WEBP · 最大 10MB</small></label><div v-if="store.design.patternImage" class="uploaded-pattern"><img :src="store.design.patternImage"><button class="soft-btn" @click="store.design.patternImage=''">移除上传底纹</button></div><label class="field">底纹图案大小 {{store.design.patternScale}}%<input v-model.number="store.design.patternScale" type="range" min="20" max="300" step="5"></label><p class="muted">上传的图片会作为可平铺纹样叠加在背景色上，左侧礼盒预览会同步更新。</p></div>
 <div class="color-row"><label>底色<input v-model="store.design.baseColor" type="color"></label><label>主色<input v-model="store.design.inkColor" type="color"></label><label>辅色<input v-model="store.design.accentColor" type="color"></label></div>
 <label class="field">图案疏密 {{store.design.density}} <input v-model.number="store.design.density" type="range" min="2" max="8"></label>
</div>
</template>
