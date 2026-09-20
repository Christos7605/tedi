import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

const certDir = path.resolve(__dirname, '../../certs')

export default defineConfig({
  plugins: [
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
    }),
    react(),
    tailwindcss(),
  ],

  optimizeDeps: {
    include: ['@tedi/shared'],
  },

  server: {
    port: 5173,
    https: {
      key: fs.readFileSync(
        path.join(certDir, 'localhost+2-key.pem'),
      ),
      cert: fs.readFileSync(
        path.join(certDir, 'localhost+2.pem'),
      ),
    },
  },
})