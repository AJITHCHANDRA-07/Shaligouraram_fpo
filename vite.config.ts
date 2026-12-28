import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom', 'lucide-react', '@supabase/supabase-js', 'zod'],
  },
  server: {
    // Dynamic OS-assigned free port (never static/occupied)
    port: 0,
    strictPort: false,
    host: '127.0.0.1',
  },
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
          three: ['three', '@react-three/fiber'],
        },
      },
    },
  },
});
