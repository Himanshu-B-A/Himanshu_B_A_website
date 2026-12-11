import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The site is served from https://himanshu-b-a.github.io/Profile_Website_Himanshu-B-A/
export default defineConfig({
  base: '/Profile_Website_Himanshu-B-A/',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei', '@react-three/postprocessing'],
        },
      },
    },
  },
})
