import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { api } from "../api";
import { errorMessage, errorStatus, isBackendDown } from "../api/errors";
import { getProviderRouterFeedMock } from "../modules/providerRoutersApi";
import { MOCK_ONLY } from "../modules/target";
import { ProviderRouter, toProviderRouter } from "../modules/types";
import { loggedOut } from "./authSlice";

// Лента: одна карточка маршрутизатора. При загрузке приложения создаётся сессия ленты:
// бэкенд кладёт в Redis 100 случайных неповторяющихся маршрутизаторов с номерами 1–100,
// «Следующий» берёт карточку с номером position + 1, после 100-й — новый набор.
interface FeedState {
  session: string | null; // ключ сессии ленты в Redis (null — mock или веб-сервис недоступен)
  position: number; // номер текущей карточки в наборе, 0 — ещё не открывали
  size: number; // карточек в наборе
  batch: number; // номер набора
  item: ProviderRouter | null;
  loading: boolean;
  notFound: boolean;
  fromMock: boolean;
  error: string | null;
}

const initialState: FeedState = {
  session: null,
  position: 0,
  size: 0,
  batch: 0,
  item: null,
  loading: false,
  notFound: false,
  fromMock: false,
  error: null,
};

// POST /api/provider_routers/feed/session — новая лента сессии в Redis (при загрузке приложения)
export const createFeedSession = createAsyncThunk<
  { session: string; size: number; batch: number } | null
>("feed/session", async () => {
  if (MOCK_ONLY) return null;
  try {
    const { data } = await api.providerRouters.createProviderRouterFeedSession();
    return { session: data.session ?? "", size: data.size ?? 0, batch: data.batch ?? 1 };
  } catch {
    return null; // без сессии лента работает по id, как раньше
  }
});

interface FeedResult {
  item: ProviderRouter | null;
  fromMock: boolean;
  position?: number;
  size?: number;
  batch?: number;
}

// 2. GET /api/provider_routers/feed?session=…&position=… — карточка с номером из набора сессии;
//    GET /api/provider_routers/feed[?id=…[&next=true]] — первая, по id или следующая карточка
export const fetchFeed = createAsyncThunk<
  FeedResult,
  { id?: number; next?: boolean; session?: string; position?: number },
  { rejectValue: string }
>("feed/fetch", async ({ id, next, session, position }, { rejectWithValue }) => {
  // GitHub Pages: веб-сервиса нет — сразу mock
  if (MOCK_ONLY) {
    return { item: (await getProviderRouterFeedMock(id, next)) ?? null, fromMock: true };
  }
  try {
    const { data } = await api.providerRouters.getProviderRouterFeed(
      session && id === undefined
        ? { session, position: position ?? 1 }
        : { ...(id !== undefined ? { id } : {}), ...(next ? { next: true } : {}) },
    );
    return {
      item: toProviderRouter(data),
      fromMock: false,
      position: data.feed_position,
      size: data.feed_size,
      batch: data.feed_batch,
    };
  } catch (error) {
    if (errorStatus(error) === 404) {
      return { item: null, fromMock: false };
    }
    if (isBackendDown(error)) {
      return { item: (await getProviderRouterFeedMock(id, next)) ?? null, fromMock: true };
    }
    return rejectWithValue(errorMessage(error, "Не удалось загрузить ленту"));
  }
});

// 7. POST /api/provider_routers/{id}/like — {"like": 1} ставит, {"like": 0} снимает
export const toggleLike = createAsyncThunk<
  { id: number; is_liked: 0 | 1; likes_count: number },
  { id: number; like: boolean },
  { rejectValue: string }
>("feed/like", async ({ id, like }, { rejectWithValue }) => {
  try {
    const { data } = await api.providerRouters.likeProviderRouter(id, { like: like ? 1 : 0 });
    return {
      id,
      is_liked: data.is_liked === 1 ? 1 : 0,
      likes_count: data.likes_count ?? 0,
    };
  } catch (error) {
    return rejectWithValue(errorMessage(error, "Не удалось поставить лайк"));
  }
});

const feedSlice = createSlice({
  name: "feed",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(createFeedSession.fulfilled, (state, action) => {
        if (!action.payload) return;
        state.session = action.payload.session;
        state.size = action.payload.size;
        state.batch = action.payload.batch;
        state.position = 0;
      })
      .addCase(fetchFeed.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchFeed.fulfilled, (state, action) => {
        state.loading = false;
        state.item = action.payload.item;
        state.notFound = action.payload.item === null;
        state.fromMock = action.payload.fromMock;
        if (action.payload.position) {
          state.position = action.payload.position;
          state.size = action.payload.size ?? state.size;
          state.batch = action.payload.batch ?? state.batch;
        }
      })
      .addCase(fetchFeed.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "Не удалось загрузить ленту";
      })
      .addCase(toggleLike.fulfilled, (state, action) => {
        if (state.item && state.item.id === action.payload.id) {
          state.item.is_liked = action.payload.is_liked;
          state.item.likes_count = action.payload.likes_count;
        }
      })
      .addCase(toggleLike.rejected, (state, action) => {
        state.error = action.payload ?? "Не удалось поставить лайк";
      })
      .addCase(loggedOut, (state) => {
        if (state.item) state.item.is_liked = 0;
      });
  },
});

export default feedSlice.reducer;
