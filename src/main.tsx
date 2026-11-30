import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { registerSW } from "virtual:pwa-register";
import "bootstrap/dist/css/bootstrap.min.css";
import "./styles.css";
import App from "./App";
import { store } from "./store";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);

// PWA: регистрация Service Worker (vite-plugin-pwa). Он кеширует bundle, и
// установленное приложение открывается с иконки на рабочем столе без адресной строки.
if ("serviceWorker" in navigator) {
  registerSW({ immediate: true });
}
