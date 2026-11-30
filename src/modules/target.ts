// Где запущено приложение.
// MOCK_ONLY — сборка для GitHub Pages (npm run deploy, режим pages): веб-сервиса там нет,
// поэтому гостевые страницы сразу берут данные из коллекции mock-объектов.
export const MOCK_ONLY = import.meta.env.MODE === "pages";

// Базовый адрес приложения: "/" локально и в bundle, "/<репозиторий>/" на GitHub Pages
export const BASE_URL = import.meta.env.BASE_URL;

// Адрес файла из папки public с учётом базового адреса
export const publicUrl = (file: string): string => BASE_URL + file.replace(/^\//, "");
