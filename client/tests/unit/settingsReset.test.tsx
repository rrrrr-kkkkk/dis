import {cleanup,render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Provider} from 'react-redux';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,expect,it,vi} from 'vitest';
import {SettingsPage} from '../../src/pages/SettingsPage/SettingsPage';
import {createAppStore} from '../../src/app/store';
import {setConnection} from '../../src/app/globalSlice';
import {apiSlice} from '../../src/app/apiSlice';
import type {ConnectionInfo,SettingValue} from '../../src/types/api';

const info:ConnectionInfo={status:'connected',llm_key_configured:true,llm_configured:true,request_timeout_seconds:30,today_cost_usd:'0.00'};
const original:SettingValue[]=[
 {key:'request_timeout_seconds',value:45,source:'file',editable:true,needs_restart:false,pending_restart:false},
 {key:'log_level',value:'warning',source:'file',editable:true,needs_restart:false,pending_restart:false},
 {key:'api_port',value:9000,source:'command',editable:false,needs_restart:true,pending_restart:false},
];
afterEach(()=>{cleanup();sessionStorage.clear();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('resets only the selected row, leaves other drafts untouched, and uses the existing save endpoint',async()=>{
 const store=createAppStore();store.dispatch(setConnection({credentials:{address:'http://127.0.0.1:8000',token:'test-token'},jwt:'test-jwt',info}));
 let rows=original;
 const fetcher=vi.fn(async(url:string,options?:RequestInit)=>{
   if(url.endsWith('/api/settings')&&options?.method==='PATCH'){
     const changes=JSON.parse(String(options.body));
     rows=rows.map(row=>row.key in changes?{...row,value:changes[row.key]}:row);
   }
   return new Response(JSON.stringify(url.endsWith('/api/auth/session')?info:rows),{status:200});
 });
 vi.stubGlobal('fetch',fetcher);
 render(<Provider store={store}><MemoryRouter><SettingsPage/></MemoryRouter></Provider>);
 const user=userEvent.setup();
 const timeout=await screen.findByLabelText('Request time-out (seconds)') as HTMLInputElement;
 const log=screen.getByLabelText('Log level') as HTMLSelectElement;
 await user.selectOptions(log,'debug');
 await user.clear(timeout);await user.type(timeout,'60');
 await user.click(screen.getByRole('button',{name:'Reset Request time-out (seconds) to default'}));
 expect(timeout.value).toBe('30');
 expect(log.value).toBe('debug');
 expect((screen.getByRole('button',{name:'Reset API port to default'}) as HTMLButtonElement).disabled).toBe(true);
 expect(fetcher.mock.calls.some(([,options])=>options?.method==='PATCH')).toBe(false);
 await user.click(screen.getByRole('button',{name:'Discard'}));
 expect(timeout.value).toBe('45');
 expect(log.value).toBe('warning');
 await user.click(screen.getByRole('button',{name:'Reset Request time-out (seconds) to default'}));
 await user.click(screen.getByRole('button',{name:'Save changes'}));
 await screen.findByText('Settings saved.');
 await waitFor(()=>expect(timeout.value).toBe('30'));
 expect(log.value).toBe('warning');
 const patches=fetcher.mock.calls.filter(([,options])=>options?.method==='PATCH');
 expect(patches).toHaveLength(1);
 expect(JSON.parse(String(patches[0][1]?.body))).toEqual({request_timeout_seconds:30});
 store.dispatch(apiSlice.util.resetApiState());
});
