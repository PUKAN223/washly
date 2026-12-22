import { configureStore, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createApi } from "@reduxjs/toolkit/query/react";
import { useDispatch, useSelector } from "react-redux";
import { api } from "./api";

export type User = { id: string; email: string; name: string; role: "USER" | "ADMIN"; avatar?: string | null };

/** Server data is cached here, so moving between pages shows the last values at once instead of a
 *  skeleton that then pushes the layout around. */
export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: async (path: string) => {
    try { return { data: await api(path) }; }
    catch (e: any) { return { error: { message: e.message as string } }; }
  },
  keepUnusedDataFor: 600,
  refetchOnMountOrArgChange: true,
  refetchOnReconnect: true,
  endpoints: (b) => ({ get: b.query<unknown, string>({ query: (path) => path }) }),
});

const auth = createSlice({
  name: "auth",
  initialState: { user: null as User | null, ready: false },
  reducers: {
    signedIn: (_, a: PayloadAction<User>) => ({ user: a.payload, ready: true }),
    signedOut: () => ({ user: null, ready: true }),
  },
});
export const { signedIn, signedOut } = auth.actions;

export const store = configureStore({
  reducer: { auth: auth.reducer, [apiSlice.reducerPath]: apiSlice.reducer },
  middleware: (d) => d().concat(apiSlice.middleware),
});
export type RootState = ReturnType<typeof store.getState>;
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
