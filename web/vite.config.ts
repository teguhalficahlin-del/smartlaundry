import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/smartlaundry/' : '/',
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          groups: [{ name: 'vendor', test: /node_modules[\\/]/, entriesAware: true, minSize: 20 * 1024, maxSize: 300 * 1024 }],
        },
      },
    },
  },
  server: { host: '127.0.0.1' },
})
