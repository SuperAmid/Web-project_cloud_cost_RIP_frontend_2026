import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const root = path.dirname(fileURLToPath(import.meta.url));

// Имя репозитория: на GitHub Pages приложение открывается по адресу
// https://superamid.github.io/web-project_cloud_cost_rip_frontend_2026/
const REPO = "web-project_cloud_cost_rip_frontend_2026";

// HTTPS для сервера Vite (реверс-прокси). Сертификаты создаются командой mkcert
// (см. README) и лежат в корне проекта: cert.key — закрытый ключ, cert.crt — сертификат.
// В git они не попадают (.gitignore). Если файлов нет — сервер работает по HTTP.
const certKey = path.resolve(root, "cert.key");
const certCrt = path.resolve(root, "cert.crt");
const https =
  fs.existsSync(certKey) && fs.existsSync(certCrt)
    ? { key: fs.readFileSync(certKey), cert: fs.readFileSync(certCrt) }
    : undefined;

// Обратный прокси через сервер фронтенда, CORS не нужен:
//  /api            → веб-сервис на Go (:8080);
//  /provider-media → S3-хранилище MinIO (:9000), бакет с изображениями и видео.
// Браузер (и телефон по IP ноутбука) обращается только к :3000, к веб-сервису ходит только прокси.
const proxy = {
  "/api": { target: "http://127.0.0.1:8080", changeOrigin: true },
  "/provider-media": { target: "http://127.0.0.1:9000", changeOrigin: true },
};

// GitHub Pages на любой неизвестный адрес отдаёт 404.html. Копия index.html под этим
// именем позволяет открыть по прямой ссылке любую страницу SPA (например, /provider_routers).
const pagesFallback = (): Plugin => ({
  name: "pages-404-fallback",
  apply: "build",
  closeBundle() {
    const dist = path.resolve(root, "dist");
    fs.copyFileSync(path.join(dist, "index.html"), path.join(dist, "404.html"));
  },
});

// Режимы сборки:
//   npm run dev          — разработка, прокси на бэкенд ноутбука, HTTPS при наличии сертификатов;
//   npm run build        — bundle для бэкенда (base "/"), копируется в ветку bundle бэкенда;
//   npm run deploy       — сборка в режиме pages (base "/REPO/", только mock) и выкладка в ветку gh-pages.
export default defineConfig(({ mode }) => {
  const pages = mode === "pages";
  const base = pages ? `/${REPO}/` : "/";

  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        // Service Worker и manifest работают и в режиме dev — чтобы установить PWA
        // на телефон по IP ноутбука (нужен HTTPS)
        devOptions: { enabled: true },
        includeAssets: ["router.svg", "apple-touch-icon.png"],
        manifest: {
          name: "Маршрутизаторы сети провайдера",
          short_name: "Маршрутизаторы",
          description: "Каталог маршрутизаторов сети провайдера: лента, плитка, добавление",
          lang: "ru",
          start_url: base,
          scope: base,
          display: "standalone",
          orientation: "portrait-primary",
          background_color: "#F5F5F5",
          theme_color: "#7700FF",
          icons: [
            { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
            { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
            { src: "maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          ],
        },
        workbox: {
          // в кеш попадает весь bundle и файлы public: приложение открывается без сети
          globPatterns: ["**/*.{js,css,html,svg,png,jpg,mp4}"],
          // запросы к веб-сервису и MinIO не подменяются страницей index.html
          navigateFallbackDenylist: [/^\/api\//, /^\/provider-media\//, /^\/swagger/],
        },
      }),
      ...(pages ? [pagesFallback()] : []),
    ],
    server: {
      port: 3000,
      // Слушать все адреса: телефон в той же сети открывает https://<IP ноутбука>:3000
      host: true,
      strictPort: true,
      https,
      proxy,
    },
    // npm run preview — собранный bundle с тем же прокси и HTTPS
    preview: {
      port: 4173,
      host: true,
      https,
      proxy,
    },
  };
});
