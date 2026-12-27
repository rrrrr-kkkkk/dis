import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ConnectionCredentials, ConnectionInfo } from '../types/api';
import { normalizeBackendAddress } from '../utils/localAddress';

export type Theme = 'light' | 'dark' | 'system';
interface GlobalState { connection: ConnectionCredentials | null; info: ConnectionInfo | null; jwt: string | null; sessionVerified: boolean; sessionNotice: string | null; theme: Theme }
const connectionKey = 'lumi.connection';
const themeKey = 'lumi.theme';

function readConnection(): {connection:ConnectionCredentials|null; jwt:string|null} {
  const empty = {connection:null,jwt:null};
  try {
    const raw = sessionStorage.getItem(connectionKey);
    if (!raw) return empty;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !('address' in parsed) || !('token' in parsed) || typeof parsed.address !== 'string' || typeof parsed.token !== 'string' || !parsed.token) return empty;
    return { connection:{address:normalizeBackendAddress(parsed.address),token:parsed.token}, jwt:'jwt' in parsed && typeof parsed.jwt==='string' && parsed.jwt.length>0 ? parsed.jwt : null };
  } catch { return empty; }
}
function readTheme(): Theme { try { const value = localStorage.getItem(themeKey); return value === 'light' || value === 'dark' ? value : 'system'; } catch { return 'system'; } }
function initialState(): GlobalState { return {...readConnection(), info:null, sessionVerified:false, sessionNotice:null, theme:readTheme()}; }
const slice = createSlice({ name:'global', initialState, reducers: {
  setConnection(state, action: PayloadAction<{credentials:ConnectionCredentials; info:ConnectionInfo; jwt:string}>) { state.connection = action.payload.credentials; state.info = action.payload.info; state.jwt = action.payload.jwt; state.sessionVerified = true; state.sessionNotice = null; },
  verifySession(state, action:PayloadAction<{jwt:string; info:ConnectionInfo}>) { if(state.connection && state.jwt === action.payload.jwt){state.sessionVerified=true;state.info=action.payload.info;state.sessionNotice=null;} },
  updateConnectionInfo(state, action:PayloadAction<ConnectionInfo>) { state.info = action.payload; },
  forgetConnection(state) { state.connection = null; state.info = null; state.jwt = null; state.sessionVerified=false; state.sessionNotice = null; },
  signOut(state) { state.jwt = null; state.info = null; state.sessionVerified=false; state.sessionNotice = null; },
  expireSession(state, action:PayloadAction<string>) { state.jwt = null; state.info = null; state.sessionVerified=false; state.sessionNotice = action.payload; },
  setTheme(state, action:PayloadAction<Theme>) { state.theme = action.payload; },
} });
export const { setConnection, verifySession, updateConnectionInfo, forgetConnection, signOut, expireSession, setTheme } = slice.actions;
export const globalReducer = slice.reducer;
export function persistConnection(connection: ConnectionCredentials | null, jwt:string|null) { try { if (connection) sessionStorage.setItem(connectionKey, JSON.stringify({...connection,...(jwt?{jwt}:{})})); else sessionStorage.removeItem(connectionKey); } catch { /* memory-only fallback */ } }
export function persistTheme(theme: Theme) { try { localStorage.setItem(themeKey, theme); } catch { /* preference remains in memory */ } }
