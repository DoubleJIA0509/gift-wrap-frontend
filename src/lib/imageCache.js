import { ref, watch } from 'vue'

const map = new Map()
export const imageRevision = ref(0)

export function imageMap() {
  return map
}

export function watchImages(design) {
  watch(
    () =>
      JSON.stringify({
        photos: design.photos.map((item) => item.src),
        qrs: design.qrs.map((item) => item.image),
        patternImage: design.patternImage,
      }),
    () => {
      const urls = [...design.photos.map((item) => item.src), ...design.qrs.map((item) => item.image), design.patternImage]
      urls.forEach((url) => {
        if (!url || map.has(url)) return
        map.set(url, null)
        const img = new Image()
        img.onload = () => {
          map.set(url, img)
          imageRevision.value += 1
        }
        img.src = url
      })
    },
    { immediate: true },
  )
}
