import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' 让打包产物使用相对路径,可部署在任意目录/子路径下
export default defineConfig({
  plugins: [react()],
  base: './',
});
