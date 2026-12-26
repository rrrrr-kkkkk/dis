import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ConnectionCredentials, ConnectionInfo, LoginResponse, User } from '../types/api';
import { normalizeBackendAddress } from '../utils/localAddress';

export type Theme = 'light' | 'dark' | 'system';
interface GlobalState { connection: ConnectionCredentials | null; info: ConnectionInfo | null; jwt: string | null; user: User | null; theme: Theme }
const connectionKey = 'lumi.connection';
const themeKey = 'lumi.theme';

function readConnection(): ConnectionCredentials | null {
  try {
    const raw = sessionStorage.getItem(connectionKey);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !('address' in parsed) || !('token' in parsed) || typeof parsed.address !== 'string' || typeof parsed.token !== 'string' || !parsed.token) return null;
    return { address: normalizeBackendAddress(parsed.address), token: parsed.token };
  } catch { return null; }
}
function readTheme(): Theme { try { const value = localStorage.getItem(themeKey); return value === 'light' || value === 'dark' ? value : 'system'; } catch { return 'system'; } }
const initialState: GlobalState = { connection: readConnection(), info: null, jwt: null, user: null, theme: readTheme() };
const slice = createSlice({ name:'global', initialState, reducers: {
  setConnection(state, action: PayloadAction<{credentials:ConnectionCredentials; info:ConnectionInfo}>) { state.connection = action.payload.credentials; state.info = action.payload.info; state.jwt = null; state.user = null; },
  updateConnectionInfo(state, action:PayloadAction<ConnectionInfo>) { state.info = action.payload; },
  forgetConnection(state) { state.connection = null; state.info = null; state.jwt = null; state.user = null; },
  signIn(state, action:PayloadAction<LoginResponse>) { state.jwt = action.payload.access_token; state.user = action.payload.user; },
  signOut(state) { state.jwt = null; state.user = null; },
  setTheme(state, action:PayloadAction<Theme>) { state.theme = action.payload; },
} });
export const { setConnection, updateConnectionInfo, forgetConnection, signIn, signOut, setTheme } = slice.actions;
export const globalReducer = slice.reducer;
export function persistConnection(connection: ConnectionCredentials | null) { try { if (connection) sessionStorage.setItem(connectionKey, JSON.stringify(connection)); else sessionStorage.removeItem(connectionKey); } catch { /* memory-only fallback */ } }
export function persistTheme(theme: Theme) { try { localStorage.setItem(themeKey, theme); } catch { /* preference remains in memory */ } }
