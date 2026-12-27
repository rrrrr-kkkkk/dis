import {afterEach,describe,expect,it,vi} from 'vitest';
import {localBaseQuery} from '../../src/app/apiSlice';
import type {BaseQueryApi} from '@reduxjs/toolkit/query';

function api(address='http://127.0.0.1:8000',signal=new AbortController().signal){return {signal,getState:()=>({global:{connection:{address,token:'test-secret'},jwt:null,info:null}}),dispatch:vi.fn(),abort:vi.fn(),extra:undefined,endpoint:'test',type:'query'} as unknown as BaseQueryApi;}
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
describe('central API layer',()=>{
  it('never fetches an external address',async()=>{const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);const result=await localBaseQuery({path:'/api/connection'},api('https://example.com'),{});expect(result.error?.code).toBe('INVALID_ADDRESS');expect(fetcher).not.toHaveBeenCalled();});
  it('encodes record search as query data and refuses unsafe route segments',async()=>{
    const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({items:[]}),{status:200}));
    vi.stubGlobal('fetch',fetcher);
    await localBaseQuery({path:'/api/notes/42/history',params:{q:'cutover & //evil.test'}},api(),{});
    expect(fetcher.mock.calls[0][0]).toBe('http://127.0.0.1:8000/api/notes/42/history?q=cutover+%26+%2F%2Fevil.test');
    expect((await localBaseQuery({path:'/api/notes/../admin'},api(),{})).error?.code).toBe('INVALID_PATH');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('puts token in header, not URL, and disallows redirects',async()=>{const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({status:'connected'}),{status:200}));vi.stubGlobal('fetch',fetcher);await localBaseQuery({path:'/api/connection'},api(),{});expect(fetcher).toHaveBeenCalledWith('http://127.0.0.1:8000/api/connection',expect.objectContaining({headers:{'X-API-Token':'test-secret'},redirect:'error'}));});
  it('distinguishes wrong token from offline',async()=>{vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({code:'TOKEN_REJECTED',message:'Token rejected'}),{status:401})));expect((await localBaseQuery({path:'/api/connection'},api(),{})).error?.code).toBe('TOKEN_REJECTED');vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));expect((await localBaseQuery({path:'/api/connection'},api(),{})).error?.code).toBe('UNREACHABLE');});
  it('times out and cancels through AbortController',async()=>{vi.useFakeTimers();vi.stubGlobal('fetch',vi.fn((_url,options:RequestInit)=>new Promise((_resolve,reject)=>{options.signal?.addEventListener('abort',()=>reject(new Error('aborted')));})));const pending=localBaseQuery({path:'/api/connection',timeoutMs:100},api(),{});await vi.advanceTimersByTimeAsync(100);expect((await pending).error?.code).toBe('TIMEOUT');});
  it('attaches both credentials and clears an expired session',async()=>{
    const context=api();
    context.getState=()=>({global:{connection:{address:'http://127.0.0.1:8000',token:'test-secret'},jwt:'session-jwt',info:null}});
    const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({code:'SESSION_EXPIRED',message:'Reconnect to Lumi.'}),{status:401}));
    vi.stubGlobal('fetch',fetcher);
    expect((await localBaseQuery({path:'/api/settings'},context,{})).error?.code).toBe('SESSION_EXPIRED');
    expect(fetcher).toHaveBeenCalledWith('http://127.0.0.1:8000/api/settings',expect.objectContaining({headers:{'X-API-Token':'test-secret',Authorization:'Bearer session-jwt'}}));
    expect(context.dispatch).toHaveBeenCalledWith(expect.objectContaining({type:'global/expireSession',payload:'Reconnect to Lumi.'}));
  });
});
