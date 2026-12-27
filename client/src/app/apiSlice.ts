import { createApi, type BaseQueryFn } from '@reduxjs/toolkit/query/react';
import type { ApiError, ConnectionCredentials, ConnectionInfo, SessionResponse, SettingValue, SettingsUpdate } from '../types/api';
import { normalizeBackendAddress } from '../utils/localAddress';
import { expireSession } from './globalSlice';

interface RequestArgs { path: string; params?: Record<string,string>; method?: 'GET'|'POST'|'PATCH'|'DELETE'; body?: unknown; credentials?: ConnectionCredentials; timeoutMs?: number }
interface ApiState { global: { connection: ConnectionCredentials | null; jwt: string | null; info: ConnectionInfo | null } }
export const localBaseQuery: BaseQueryFn<RequestArgs, unknown, ApiError> = async (args, api) => {
  const state = (api.getState() as ApiState).global;
  const connection = args.credentials ?? state.connection;
  if (!connection) return {error:{code:'NOT_CONNECTED',message:'Connect to your local backend first.'}};
  let origin: string;
  try { origin = normalizeBackendAddress(connection.address); } catch { return {error:{code:'INVALID_ADDRESS',message:'Only a local backend address is allowed.'}}; }
  if (!/^\/api\/(?:[a-z]+|[0-9]+)(?:\/(?:[a-z]+|[0-9]+))*$/.test(args.path)) return {error:{code:'INVALID_PATH',message:'The API route is not allowed.'}};
  const controller = new AbortController();
  let timedOut = false;
  const abort = () => controller.abort();
  if (api.signal.aborted) controller.abort(); else api.signal.addEventListener('abort', abort, {once:true});
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, args.timeoutMs ?? (state.info?.request_timeout_seconds ?? 30)*1000);
  try {
    const headers: Record<string,string> = {'X-API-Token':connection.token};
    if (state.jwt && !args.credentials) headers.Authorization = `Bearer ${state.jwt}`;
    if (args.body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${origin}${args.path}${args.params ? '?' + new URLSearchParams(args.params).toString() : ''}`, {method: args.method ?? 'GET', headers, body: args.body === undefined ? undefined : JSON.stringify(args.body), signal:controller.signal, credentials:'omit', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer'});
    if (response.status === 204) return {data:null};
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const error: ApiError = {status:response.status, code: typeof data?.code === 'string' ? data.code : 'HTTP_ERROR', message: typeof data?.message === 'string' ? data.message : 'The backend could not complete the request.', request_id: data?.request_id, fields: data?.fields, details: data?.details};
      if (!args.credentials && state.jwt && (error.code === 'SESSION_EXPIRED' || error.code === 'TOKEN_REJECTED') && (api.getState() as ApiState).global.jwt === state.jwt) api.dispatch(expireSession(error.message));
      return {error};
    }
    if (data === null) return {error:{code:'INVALID_RESPONSE',message:'The backend returned an unexpected response. Check that this is Lumi.'}};
    return {data};
  } catch {
    if (timedOut) return {error:{code:'TIMEOUT',message:'The backend is taking too long. Check whether it is busy, then retry.'}};
    if (controller.signal.aborted) return {error:{code:'CANCELLED',message:'Request cancelled.'}};
    return {error:{code:'UNREACHABLE',message:'Nothing answered at the backend address. Check the port, start the server and verify its CORS settings.'}};
  } finally { clearTimeout(timer); api.signal.removeEventListener('abort',abort); }
};
export const apiSlice = createApi({ reducerPath:'lumiApi',baseQuery:localBaseQuery,tagTypes:['Settings','Records','History'],endpoints: build => ({
  connect:build.mutation<SessionResponse,ConnectionCredentials>({query:credentials=>({path:'/api/auth/session',method:'POST',credentials,timeoutMs:8000})}),
  status:build.query<ConnectionInfo,void>({query:()=>({path:'/api/auth/session',timeoutMs:8000})}),
  logout:build.mutation<null,void>({query:()=>({path:'/api/auth/session',method:'DELETE',timeoutMs:8000})}),
  settings:build.query<SettingValue[],void>({query:()=>({path:'/api/settings'}),providesTags:['Settings']}),
  updateSettings:build.mutation<SettingValue[],SettingsUpdate>({query:body=>({path:'/api/settings',method:'PATCH',body}),invalidatesTags:['Settings']}),
  chooseDataFolder:build.mutation<{path:string|null},void>({query:()=>({path:'/api/settings/folder',method:'POST',timeoutMs:180000})}),
}) });
export const {useConnectMutation,useStatusQuery,useLogoutMutation,useSettingsQuery,useUpdateSettingsMutation,useChooseDataFolderMutation} = apiSlice;

export function friendlyError(error:unknown):ApiError | null {
  if (!error) return null;
  if (typeof error === 'object' && 'name' in error && error.name === 'AbortError') return {code:'CANCELLED',message:'Request cancelled.'};
  if (typeof error === 'object' && 'code' in error && 'message' in error && typeof error.code === 'string' && typeof error.message === 'string') return error as ApiError;
  return {code:'UNKNOWN',message:'Something went wrong. Try again.'};
}
