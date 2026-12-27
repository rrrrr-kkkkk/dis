import {describe,expect,it} from 'vitest';
import {settingsSchema} from '../../src/modules/settings/settingsSchema';
import {connectionSchema} from '../../src/modules/connection/connectionSchema';
import {emptyRecord,recordSchema} from '../../src/modules/records/recordSchema';
import {uncertainSave} from '../../src/modules/records/recordSaveSafety';

describe('input boundaries',()=>{
 it('rejects invalid settings before calling the API',()=>{
   for(const value of [{request_timeout_seconds:'0'},{request_timeout_seconds:'121'},{max_parallel_jobs:'1.5'},{api_port:'65536'},{log_level:'trace'},{daily_briefing_time:'24:00'},{data_folder:' '},{data_folder:'a'.repeat(261)}])
     expect(settingsSchema.safeParse(value).success).toBe(false);
   expect(settingsSchema.safeParse({request_timeout_seconds:'120',api_port:'65535'}).success).toBe(true);
 });
 it('rejects remote addresses and token whitespace',()=>{
   expect(connectionSchema.safeParse({address:'https://example.com',token:'valid'}).success).toBe(false);
   expect(connectionSchema.safeParse({address:'127.0.0.1:8000',token:'token '}).success).toBe(false);
   expect(connectionSchema.safeParse({address:'127.0.0.1:8000',token:''}).success).toBe(false);
 });
 it('checks record field lengths and allowed values',()=>{
   for(const patch of [{title:'x'.repeat(201)},{project:'x'.repeat(101)},{content:'x'.repeat(20001)},{priority:'urgent'},{status:'invalid'},{pinned:'true'},{due:'2026-12-27T12:00:00Z'}])
     expect(recordSchema('notes').safeParse({...emptyRecord,title:'Valid',...patch}).success).toBe(false);
 });
 it('keeps retry keys after unknown server errors but not deterministic validation failures',()=>{
   expect(uncertainSave({code:'HTTP_ERROR',message:'Failed',status:502})).toBe(true);
   expect(uncertainSave({code:'SESSION_EXPIRED',message:'Reconnect',status:401})).toBe(true);
   expect(uncertainSave({code:'VALIDATION_ERROR',message:'Invalid',status:422})).toBe(false);
 });
});
