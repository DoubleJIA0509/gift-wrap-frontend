import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    dedupe: ['vue', 'pinia'] // 强制只用同一个 vue 和 pinia 实例
  },
  server: {
    allowedHosts: ['.ngrok-free.dev']
  }
})