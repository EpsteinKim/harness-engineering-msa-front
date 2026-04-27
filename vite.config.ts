/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const BACKEND = process.env.VITE_DEV_BACKEND ?? 'http://localhost:8080'
// const BACKEND = process.env.VITE_DEV_BACKEND ?? 'http://localhost'

// https://vite.dev/config/
/** @type {import('vite').UserConfig} */
export default defineConfig({
    plugins: [react(), tailwindcss()],
    server: {
        proxy: {
            '/api': { target: BACKEND, changeOrigin: true },
            '/api-docs': { target: BACKEND, changeOrigin: true },
            '/swagger-ui': { target: BACKEND, changeOrigin: true },
            '/v3/api-docs': { target: BACKEND, changeOrigin: true },
        },
    },
    test: {
        environment: 'jsdom',
        setupFiles: ['./src/__tests__/setup.ts'],
        include: ['src/__tests__/**/*.test.{ts,tsx}'],
    },
})
