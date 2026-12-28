import {act,cleanup,render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Provider} from 'react-redux';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {App} from '../../src/App';
import {apiSlice} from '../../src/app/apiSlice';
import {forgetConnection,signOut} from '../../src/app/globalSlice';
import {createAppStore} from '../../src/app/store';

vi.mock('../../src/pages/SettingsPage/SettingsPage',()=>({SettingsPage:()=> <h1>Settings</h1>}));

const connection={address:'http://127.0.0.1:8000',token:'local-test-token',jwt:'saved-jwt'};
const info={status:'connected',llm_key_configured:false,llm_configured:false,request_timeout_seconds:30,today_cost_usd:'0.00'};
const stores:ReturnType<typeof createAppStore>[]=[];

beforeEach(()=>{
  sessionStorage.clear();
  localStorage.clear();
  vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})));
});

afterEach(()=>{
  cleanup();
  for(const store of stores) store.dispatch(apiSlice.util.resetApiState());
  stores.length=0;
  sessionStorage.clear();
  localStorage.clear();
  vi.unstubAllGlobals();
});

function renderReload(saved:object=connection){
  sessionStorage.setItem('lumi.connection',JSON.stringify(saved));
  const store=createAppStore();
  stores.push(store);
  render(<Provider store={store}><MemoryRouter initialEntries={['/settings']}><App/></MemoryRouter></Provider>);
  return store;
}

it('restores a saved JWT only after verification with the backend',async()=>{
  let respond!:(response:Response)=>void;
  const fetcher=vi.fn(()=>new Promise<Response>(resolve=>{respond=resolve;}));
  vi.stubGlobal('fetch',fetcher);
  const store=renderReload();
  expect(screen.getByRole('heading',{name:'Verifying session'})).toBeTruthy();
  expect(screen.queryByRole('heading',{name:'Settings'})).toBeNull();
  expect(store.getState().global.sessionVerified).toBe(false);
  await waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(1));
  expect(fetcher).toHaveBeenCalledWith('http://127.0.0.1:8000/api/auth/session',expect.objectContaining({method:'GET',headers:{'X-API-Token':'local-test-token',Authorization:'Bearer saved-jwt'}}));
  await act(async()=>{respond(new Response(JSON.stringify(info),{status:200}));});
  expect(await screen.findByRole('heading',{name:'Settings'})).toBeTruthy();
  expect(store.getState().global.jwt).toBe('saved-jwt');
  expect(store.getState().global.sessionVerified).toBe(true);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem('lumi.connection')).toBeNull();
});

it('clears a rejected JWT and returns to Connect with the local token retained',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({code:'SESSION_EXPIRED',message:'Reconnect to Lumi.'}),{status:401})));
  const store=renderReload();
  expect(await screen.findByRole('heading',{name:'Connect to Lumi'})).toBeTruthy();
  expect(screen.getByText('Reconnect to Lumi.')).toBeTruthy();
  expect(store.getState().global.jwt).toBeNull();
  expect(sessionStorage.getItem('lumi.connection')).not.toContain('saved-jwt');
  expect((screen.getByLabelText(/Access token/) as HTMLInputElement).value).toBe('local-test-token');
});

it('keeps the saved session when offline and verifies it on retry',async()=>{
  const fetcher=vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(new Response(JSON.stringify(info),{status:200}));
  vi.stubGlobal('fetch',fetcher);
  const store=renderReload();
  expect(await screen.findByRole('heading',{name:'Backend not reachable'})).toBeTruthy();
  expect(store.getState().global.jwt).toBe('saved-jwt');
  expect(store.getState().global.sessionVerified).toBe(false);
  expect(screen.queryByRole('heading',{name:'Settings'})).toBeNull();
  await userEvent.setup().click(screen.getByRole('button',{name:'Retry now'}));
  expect(await screen.findByRole('heading',{name:'Settings'})).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('can forget an unreachable session without entering the app',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));
  renderReload();
  await screen.findByRole('heading',{name:'Backend not reachable'});
  await userEvent.setup().click(screen.getByRole('button',{name:'Forget this token'}));
  expect(await screen.findByRole('heading',{name:'Connect to Lumi'})).toBeTruthy();
  expect(sessionStorage.getItem('lumi.connection')).toBeNull();
});

it('does not silently create a new JWT with a legacy saved token or after disconnect',async()=>{
  const fetcher=vi.fn();
  vi.stubGlobal('fetch',fetcher);
  const store=renderReload({address:connection.address,token:connection.token});
  expect(await screen.findByRole('heading',{name:'Connect to Lumi'})).toBeTruthy();
  expect(fetcher).not.toHaveBeenCalled();
  expect(store.getState().global.jwt).toBeNull();
});

it('removes the persisted JWT on disconnect and all credentials on forget',()=>{
  sessionStorage.setItem('lumi.connection',JSON.stringify(connection));
  const store=createAppStore();
  stores.push(store);
  store.dispatch(signOut());
  expect(JSON.parse(sessionStorage.getItem('lumi.connection')!)).toEqual({address:connection.address,token:connection.token});
  store.dispatch(forgetConnection());
  expect(sessionStorage.getItem('lumi.connection')).toBeNull();
});

it('allows changing an offline backend address without forgetting the local access token',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));
  const store=renderReload();
  await screen.findByRole('heading',{name:'Backend not reachable'});
  await userEvent.setup().click(screen.getByRole('button',{name:'Change backend address'}));
  expect(await screen.findByRole('heading',{name:'Connect to Lumi'})).toBeTruthy();
  expect(store.getState().global.jwt).toBeNull();
  expect(store.getState().global.connection?.token).toBe(connection.token);
});
