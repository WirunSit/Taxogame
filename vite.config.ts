import { defineConfig } from 'vite';


export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: {
        main: import.meta.dirname + '/index.html',
        teacher: import.meta.dirname + '/teacher.html',
      },
    },
  },
  test: { environment: 'node' },
} as any);
