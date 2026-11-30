import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { api } from "../api";
import { errorMessage, isBackendDown } from "../api/errors";
import { getProviderRoutersMock } from "../modules/providerRoutersApi";
import { MOCK_ONLY } from "../modules/target";
import { ProviderRouter, toProviderRouter } from "../modules/types";
import { loggedOut } from "./authSlice";

// Плитка маршрутизаторов с пагинацией. Запросы к API выполняются в async thunk,
// компонент только вызывает dispatch(action) и читает данные через useSelector.
export const PAGE_SIZE = 12; // карточек на странице (limit)

interface ProviderRoutersState {
  sliderValue: number; // значение слайдера — сохраняется при переходе между страницами
  minBandwidthMbps: number; // применённый фильтр
  page: number; // текущая страница, с 1
  pages: number; // всего страниц
  total: number; // всего маршрутизаторов по фильтру
  queryMs: number | null; // время запросов к БД на бэкенде (COUNT и выборка страницы)
  items: ProviderRouter[];
  loading: boolean;
  fromMock: boolean; // веб-сервис недоступен — показана коллекция mock-объектов
  error: string | null;
}

const initialState: ProviderRoutersState = {
  sliderValue: 0,
  minBandwidthMbps: 0,
  page: 1,
  pages: 0,
  total: 0,
  queryMs: null,
  items: [],
  loading: false,
  fromMock: false,
  error: null,
};

interface PageResult {
  items: ProviderRouter[];
  total: number;
  pages: number;
  queryMs: number | null;
  fromMock: boolean;
}

// Страница из коллекции mock-объектов — так же, как LIMIT/OFFSET на бэкенде
const mockPage = async (minBandwidthMbps: number, page: number): Promise<PageResult> => {
  const all = await getProviderRoutersMock({ minBandwidthMbps });
  return {
    items: all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: all.length,
    pages: Math.ceil(all.length / PAGE_SIZE),
    queryMs: null,
    fromMock: true,
  };
};

// 1. GET /api/provider_routers?min_bandwidth_mbps=…&page=…&limit=12 — страница с фильтром
export const fetchProviderRouters = createAsyncThunk<
  PageResult,
  { minBandwidthMbps: number; page: number },
  { rejectValue: string }
>("providerRouters/fetch", async ({ minBandwidthMbps, page }, { rejectWithValue }) => {
  // GitHub Pages: веб-сервиса нет — сразу mock
  if (MOCK_ONLY) {
    return mockPage(minBandwidthMbps, page);
  }
  try {
    const { data } = await api.providerRouters.getProviderRouters({
      ...(minBandwidthMbps ? { min_bandwidth_mbps: minBandwidthMbps } : {}),
      page,
      limit: PAGE_SIZE,
    });
    return {
      items: (data.data ?? []).map(toProviderRouter),
      total: data.total ?? 0,
      pages: data.pages ?? 0,
      queryMs: data.query_ms ?? null,
      fromMock: false,
    };
  } catch (error) {
    if (isBackendDown(error)) {
      return mockPage(minBandwidthMbps, page);
    }
    return rejectWithValue(errorMessage(error, "Не удалось загрузить маршрутизаторы"));
  }
});

// 6. DELETE /api/provider_routers/{id} — логическое удаление своего маршрутизатора
export const deleteProviderRouter = createAsyncThunk<number, number, { rejectValue: string }>(
  "providerRouters/delete",
  async (id, { rejectWithValue }) => {
    try {
      await api.providerRouters.deleteProviderRouter(id);
      return id;
    } catch (error) {
      return rejectWithValue(errorMessage(error, "Не удалось удалить маршрутизатор"));
    }
  },
);

const providerRoutersSlice = createSlice({
  name: "providerRouters",
  initialState,
  reducers: {
    sliderChanged(state, action: PayloadAction<number>) {
      state.sliderValue = action.payload;
    },
    // новый фильтр — с первой страницы
    filterApplied(state) {
      state.minBandwidthMbps = state.sliderValue;
      state.page = 1;
    },
    pageChanged(state, action: PayloadAction<number>) {
      state.page = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProviderRouters.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProviderRouters.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload.items;
        state.total = action.payload.total;
        state.pages = action.payload.pages;
        state.queryMs = action.payload.queryMs;
        state.fromMock = action.payload.fromMock;
      })
      .addCase(fetchProviderRouters.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Не удалось загрузить маршрутизаторы";
      })
      .addCase(deleteProviderRouter.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload);
        state.total = Math.max(0, state.total - 1);
      })
      .addCase(deleteProviderRouter.rejected, (state, action) => {
        state.error = action.payload ?? "Не удалось удалить маршрутизатор";
      })
      // после выхода карточки больше не «свои»
      .addCase(loggedOut, (state) => {
        state.items = state.items.map((item) => ({ ...item, is_own: 0 }));
      });
  },
});

export const { sliderChanged, filterApplied, pageChanged } = providerRoutersSlice.actions;
export default providerRoutersSlice.reducer;
