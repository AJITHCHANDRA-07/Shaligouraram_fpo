import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

function pwaAutoVersionPlugin(): Plugin {
  return {
    name: 'pwa-auto-version',
    closeBundle() {
      const distSw = path.resolve(process.cwd(), 'dist/sw.js');
      if (fs.existsSync(distSw)) {
        const version = `shaligouraram-fpo-${Date.now()}`;
        const raw = fs.readFileSync(distSw, 'utf8');
        fs.writeFileSync(distSw, raw.replace(/shaligouraram-fpo-[^']+/, version), 'utf8');
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), pwaAutoVersionPlugin()],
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
