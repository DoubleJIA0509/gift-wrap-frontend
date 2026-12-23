export const BOXES = [
  {
    id: 's',
    name: '小号礼盒',
    paper: '70 × 50 cm',
    wMm: 700,
    hMm: 500,
    length: 20,
    width: 14,
    height: 8,
    hint: '书本、小相册',
  },
  {
    id: 'm',
    name: '标准礼盒',
    paper: '90 × 60 cm',
    wMm: 900,
    hMm: 600,
    length: 30,
    width: 20,
    height: 12,
    hint: '鞋盒大小',
  },
  {
    id: 'l',
    name: '大号礼盒',
    paper: '100 × 70 cm',
    wMm: 1000,
    hMm: 700,
    length: 36,
    width: 24,
    height: 14,
    hint: '正装礼盒',
  },
  {
    id: 'xl',
    name: '组合礼盒',
    paper: '120 × 80 cm',
    wMm: 1200,
    hMm: 800,
    length: 42,
    width: 30,
    height: 16,
    hint: '几件礼物一起包',
  },
]

export function boxById(id) {
  return BOXES.find((item) => item.id === id) || BOXES[1]
}


export const BOX_STYLES = [
  { id: 'classic', name: '天地盖礼盒', hint: '经典翻盖' },
  { id: 'shoe', name: '鞋盒式长方盒', hint: '长方形盒身' },
  { id: 'square', name: '方形礼盒', hint: '适合小礼物' },
  { id: 'slim', name: '扁平礼盒', hint: '适合衣物、卡片' },
  { id: 'drawer', name: '抽屉式礼盒', hint: '抽拉结构' },
  { id: 'round', name: '圆柱礼盒', hint: '圆筒造型预览' },
  { id: 'tall', name: '高筒礼盒', hint: '高挑比例' },
  { id: 'pillow', name: '枕头盒', hint: '两端弧形折叠' },
]

export function recommendPaper(length, width, height, allowance = 4) {
  const a = 2 * (length + height) + allowance
  const b = 2 * (width + height) + allowance
  const rotated = `${Math.ceil(Math.min(a,b))} × ${Math.ceil(Math.max(a,b))} cm`
  return { width: Math.ceil(a), height: Math.ceil(b), rotated, formula: `2×(长+高)+${allowance}cm × 2×(宽+高)+${allowance}cm` }
}
