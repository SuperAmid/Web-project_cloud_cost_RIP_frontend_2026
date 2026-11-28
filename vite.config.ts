import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    // Слушать все адреса (и IPv4, и IPv6): на Windows Vite иначе открывает
    // только ::1, а браузер ищет localhost по 127.0.0.1 и не находит страницу.
    host: true,
    strictPort: true,
    // Обратный прокси через сервер фронтенда, CORS не нужен:
    //  /api            → веб-сервис на Go (:8080);
    //  /provider-media → S3-хранилище MinIO (:9000), бакет с изображениями и видео.
    // Браузер обращается только к :3000. Адреса — явно IPv4: на Windows localhost может уйти в ::1.
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8080",
        changeOrigin: true,
      },
      "/provider-media": {
        target: "http://127.0.0.1:9000",
        changeOrigin: true,
      },
    },
  },
});
