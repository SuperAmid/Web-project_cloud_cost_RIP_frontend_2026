import { FC, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { BottomNav } from "./components/BottomNav";
import { ROUTES } from "./Routes";
import { useAppDispatch } from "./store";
import { createFeedSession } from "./store/feedSlice";

// Общая обёртка всех страниц: содержимое текущей страницы (Outlet) и навигация.
// На телефоне навигация внизу экрана, на планшете и компьютере — сверху (styles.css).
export const AppLayout: FC = () => {
  const { pathname } = useLocation();
  const dispatch = useAppDispatch();

  // При загрузке приложения — новая лента сессии: 100 случайных карточек в Redis
  useEffect(() => {
    dispatch(createFeedSession());
  }, [dispatch]);

  // класс страницы: лента — видео во весь экран и тёмная строка состояния
  const pageClass = pathname.startsWith(ROUTES.FEED) ? "page-feed" : "page-grid";

  return (
    <div className={`phone ${pageClass}`}>
      <main className="phone-shell">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
};
