/// <reference types="vitest/config" />
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5750',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: '../app/OllamaClient/wwwroot',
    emptyOutDir: true,
  },
  test: {
    environment: 'jsdom',
  },
})
