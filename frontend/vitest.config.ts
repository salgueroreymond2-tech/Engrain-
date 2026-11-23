import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'node:url';

const configDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({ plugins: [react()], resolve: { alias: { '@': path.resolve(configDir, './src') } }, test: { environment: 'jsdom', setupFiles: './src/test/setup.ts', globals: true, exclude: ['node_modules/**', 'dist/**', 'e2e/**'] } });
