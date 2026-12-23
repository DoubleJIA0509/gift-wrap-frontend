<script setup>
import { computed } from 'vue'
import { BOXES, BOX_STYLES, recommendPaper } from '../lib/boxes'
import { useDesignStore } from '../stores/design'
const store = useDesignStore()
const d = store.design
const dims = computed(() => d.useCustomBox ? d.customBox : (BOXES.find(b=>b.id===d.boxId)||BOXES[1]))
const paper = computed(() => recommendPaper(Number(dims.value.length)||1, Number(dims.value.width)||1, Number(dims.value.height)||1))
function choose(b){d.boxId=b.id;d.useCustomBox=false}
</script>
<template>
<div class="stack">
 <p class="lead">选择盒型或输入礼盒实际尺寸。包装纸建议尺寸按盒身展开公式计算，并额外预留 4cm 包边余量；特殊结构请先打样确认。</p>
 <div class="choice-grid box-style-grid"><button v-for="s in BOX_STYLES" :key="s.id" class="choice" :class="{on:d.boxStyle===s.id}" @click="d.boxStyle=s.id"><strong>{{s.name}}</strong><small>{{s.hint}}</small></button></div>
 <div class="filter-block"><b>常用尺寸</b><div class="choice-grid"><button v-for="b in BOXES" :key="b.id" class="choice" :class="{on:d.boxId===b.id&&!d.useCustomBox}" @click="choose(b)"><strong>{{b.name}}</strong><span>{{b.length}} × {{b.width}} × {{b.height}} cm</span><small>{{b.hint}}</small></button></div></div>
 <div class="subcard"><h3>自定义盒子尺寸（厘米）</h3><div class="dimension-grid"><label>长<input type="number" min="1" max="200" step="0.5" v-model.number="d.customBox.length" @input="d.useCustomBox=true"></label><label>宽<input type="number" min="1" max="200" step="0.5" v-model.number="d.customBox.width" @input="d.useCustomBox=true"></label><label>高<input type="number" min="1" max="200" step="0.5" v-model.number="d.customBox.height" @input="d.useCustomBox=true"></label></div><button class="soft-btn" @click="d.useCustomBox=true">使用自定义尺寸</button><div class="paper-recommend"><b>建议包装纸尺寸</b><strong>{{paper.rotated}}</strong><small>按展开公式估算，未包含特殊折边、盒盖结构及裁切损耗。</small></div></div>
 <p class="note">盒型预览会按长宽高实时调整。抽屉盒、圆柱盒、枕头盒为造型预览，正式印刷前仍需对应刀模展开图。</p>
</div>
</template>
