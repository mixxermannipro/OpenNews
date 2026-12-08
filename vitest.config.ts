import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    include: ['src/components/__tests__/**/*.test.tsx'],
    setupFiles: ['./src/components/__tests__/setup.ts'],
    clearMocks: true,
    restoreMocks: true,
  },
});
