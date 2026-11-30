import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import reflectDevPlugin from './server/devPlugin';

export default defineConfig({
  plugins: [react(), reflectDevPlugin()],
  base: '/beyond-words/',
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
