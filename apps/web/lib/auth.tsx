"use client";
import { useCallback, useEffect } from "react";
import { Provider } from "react-redux";
import { setupListeners } from "@reduxjs/toolkit/query";
import { api, ApiError } from "./api";
import { apiSlice, signedIn, signedOut, store, useAppDispatch, useAppSelector, type User } from "./store";

export type { User };

/** Restores the session once, for the whole app. */
function Session({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const off = setupListeners(store.dispatch);
    if (!localStorage.getItem("washly_token")) dispatch(signedOut());
    else api<User>("/api/auth/me").then((u) => dispatch(signedIn(u))).catch((e) => {
      if (e instanceof ApiError && e.status === 401) localStorage.removeItem("washly_token"); // keep the login through a network blip
      dispatch(signedOut());
    });
    return off;
  }, [dispatch]);
  return <>{children}</>;
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => <Provider store={store}><Session>{children}</Session></Provider>;

export function useAuth() {
  const dispatch = useAppDispatch();
  const { user, ready } = useAppSelector((s) => s.auth);
  const done = useCallback((r: { token: string; user: User }) => {
    localStorage.setItem("washly_token", r.token);
    dispatch(apiSlice.util.resetApiState()); // never show the previous member's data
    dispatch(signedIn(r.user));
  }, [dispatch]);
  const login = useCallback(async (email: string, password: string) => done(await api("/api/auth/login", { body: { email, password } })), [done]);
  const register = useCallback(async (name: string, email: string, password: string) => done(await api("/api/auth/register", { body: { name, email, password } })), [done]);
  const update = useCallback(async (body: { name?: string; email?: string; password?: string; currentPassword?: string; avatar?: string | null }) => {
    dispatch(signedIn(await api<User>("/api/auth/me", { method: "PATCH", body })));
  }, [dispatch]);
  const logout = useCallback(() => {
    api("/api/auth/logout", { method: "POST", body: {} }).catch(() => {});
    localStorage.removeItem("washly_token");
    dispatch(signedOut());
    dispatch(apiSlice.util.resetApiState());
  }, [dispatch]);
  return { user, ready, login, register, update, logout };
}
