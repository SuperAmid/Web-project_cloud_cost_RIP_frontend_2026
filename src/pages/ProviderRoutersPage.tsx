import { FC, useEffect } from "react";
import { Alert, Spinner } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import { BandwidthFilter } from "../components/BandwidthFilter";
import { Pagination } from "../components/Pagination";
import { ProviderRouterTile } from "../components/ProviderRouterTile";
import { MOCK_ONLY } from "../modules/target";
import { ROUTES } from "../Routes";
import { useAppDispatch, useAppSelector, useIsAuth } from "../store";
import {
  deleteProviderRouter,
  fetchProviderRouters,
  filterApplied,
  pageChanged,
  sliderChanged,
} from "../store/providerRoutersSlice";

// Плитка: опубликованные маршрутизаторы (2–4 столбца в зависимости от ширины экрана, styles.css) и фильтр по пропускной способности.
// Значение слайдера и применённый фильтр хранятся в Redux, поэтому сохраняются
// при переходе на другие страницы и обратно.
export const ProviderRoutersPage: FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const isAuth = useIsAuth();
  const { sliderValue, minBandwidthMbps, page, pages, total, queryMs, items, loading, fromMock, error } =
    useAppSelector((state) => state.providerRouters);

  // Страница загружается при открытии, после применения фильтра, смены страницы и входа/выхода
  // (от токена зависит is_own). Фильтр и номер страницы хранятся в Redux.
  useEffect(() => {
    dispatch(fetchProviderRouters({ minBandwidthMbps, page }));
  }, [dispatch, minBandwidthMbps, page, isAuth]);

  const handleDelete = async (id: number) => {
    await dispatch(deleteProviderRouter(id));
    dispatch(fetchProviderRouters({ minBandwidthMbps, page })); // страница дополняется следующей карточкой
  };

  return (
    <div className="page-grid-content">
      <header className="page-header">
        <p className="eyebrow">Сеть провайдера · ЛР7</p>
        <h1>Маршрутизаторы</h1>
        <p>
          {MOCK_ONLY
            ? "GitHub Pages: показаны mock-данные."
            : fromMock
            ? "Веб-сервис недоступен — показаны mock-данные."
            : "Показаны опубликованные маршрутизаторы."}
        </p>
      </header>

      <BandwidthFilter
        value={sliderValue}
        min={0}
        max={100000}
        step={1000}
        onChange={(value) => dispatch(sliderChanged(value))}
        onSubmit={() => dispatch(filterApplied())}
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <p className="page-stats">
        Найдено: <b>{total.toLocaleString("ru-RU")}</b> · страница {pages ? page : 0} из{" "}
        {pages.toLocaleString("ru-RU")}
        {queryMs !== null && (
          <>
            {" "}
            · запрос к БД: <b>{queryMs.toFixed(1)} мс</b>
          </>
        )}
      </p>

      {loading ? (
        <div className="page-loader">
          <Spinner animation="border" />
        </div>
      ) : items.length === 0 ? (
        <p className="empty-state">Маршрутизаторы с таким значением не найдены.</p>
      ) : (
        <section className="provider_router_grid">
          {items.map((item) => (
            <ProviderRouterTile
              key={item.id}
              {...item}
              canDelete={isAuth && item.is_own === 1}
              onDelete={() => handleDelete(item.id)}
              onClick={() => navigate(`${ROUTES.FEED}/${item.id}`)}
            />
          ))}
        </section>
      )}

      <Pagination page={page} pages={pages} onChange={(n) => dispatch(pageChanged(n))} />
    </div>
  );
};
