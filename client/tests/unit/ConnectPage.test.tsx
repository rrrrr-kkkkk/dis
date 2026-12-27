import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { apiSlice } from '../../src/app/apiSlice';
import { forgetConnection } from '../../src/app/globalSlice';
import { store } from '../../src/app/store';
import { ConnectPage } from '../../src/pages/ConnectPage/ConnectPage';

const info={status:'connected',llm_key_configured:false,llm_configured:false,request_timeout_seconds:30,today_cost_usd:'0.00'};

afterEach(()=>{
  cleanup();
  store.dispatch(forgetConnection());
  store.dispatch(apiSlice.util.resetApiState());
  vi.unstubAllGlobals();
});

function renderConnection(){
  render(<Provider store={store}><MemoryRouter initialEntries={['/connect']}><Routes>
    <Route path="/connect" element={<ConnectPage/>}/>
    <Route path="/settings" element={<h1>Settings</h1>}/>
  </Routes></MemoryRouter></Provider>);
}

it('exchanges the local token for a JWT and opens Settings directly',async()=>{
  const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({...info,access_token:'session-jwt',token_type:'bearer',expires_in:3600}),{status:200}));
  vi.stubGlobal('fetch',fetcher);
  renderConnection();
  const user=userEvent.setup();
  await user.type(screen.getByLabelText(/Access token/),'test-local-token');
  await user.click(screen.getByRole('button',{name:'Connect'}));
  expect(await screen.findByRole('heading',{name:'Settings'})).toBeTruthy();
  expect(fetcher).toHaveBeenCalledWith('http://127.0.0.1:8000/api/auth/session',expect.objectContaining({method:'POST',headers:{'X-API-Token':'test-local-token'}}));
  expect(store.getState().global.jwt).toBe('session-jwt');
  expect(store.getState().global.info).toEqual(info);
  expect(sessionStorage.getItem('lumi.connection')).toContain('test-local-token');
  expect(sessionStorage.getItem('lumi.connection')).not.toContain('session-jwt');
  expect(localStorage.getItem('lumi.connection')).toBeNull();
});

it('does not establish a session if the backend rejects the token',async()=>{
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({code:'TOKEN_REJECTED',message:'Check the token.'}),{status:401})));
  renderConnection();
  const user=userEvent.setup();
  await user.type(screen.getByLabelText(/Access token/),'wrong');
  await user.click(screen.getByRole('button',{name:'Connect'}));
  expect(await screen.findByText('Token rejected',{exact:true})).toBeTruthy();
  expect(store.getState().global.jwt).toBeNull();
  await waitFor(()=>expect(screen.getByRole('button',{name:'Connect'})).toBeTruthy());
});
