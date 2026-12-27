import type {ApiError} from '../../types/api';
import type {ItemRecord,RecordKind} from '../../types/records';
import {recordSchema} from './recordSchema';
import {z} from 'zod';

export function uncertainSave(error:ApiError|null){
  return !error||(error.status!==undefined&&(error.status>=500||error.status===408||error.status===401))||
    ['TIMEOUT','UNREACHABLE','DATABASE_ERROR','CANCELLED','UNKNOWN','INTERNAL_ERROR','INVALID_RESPONSE','TOKEN_REJECTED','SESSION_EXPIRED'].includes(error.code);
}

export function confirmedRecord(value:unknown,kind:RecordKind,id?:number):ItemRecord{
  const result=recordSchema(kind).extend({
    id:z.number().int().positive(),kind:z.literal(kind),version:z.number().int().positive(),
    state:z.enum(['active','archived','trash']),updated_at:z.string().datetime({offset:true}),deleted_at:z.string().datetime({offset:true}).nullable(),
  }).safeParse(value);
  if(!result.success||(id!==undefined&&result.data.id!==id)){
    throw {code:'INVALID_RESPONSE',message:'The save response could not be confirmed. Retry the same request.'} satisfies ApiError;
  }
  return result.data;
}

export function saveFailureMessage(error:ApiError|null){
  if(error?.code==='VALIDATION_ERROR'&&Array.isArray(error.fields)){
    const tagUnsupported=error.fields.some(field=>field.field==='data.tag'&&/extra inputs/i.test(field.message));
    if(tagUnsupported)return 'The backend is running an older version. Restart the backend and retry Save.';
    const first=error.fields.find(field=>typeof field.field==='string'&&typeof field.message==='string');
    if(first){
      const key=first.field.split('.').at(-1)??'Field';
      return key.charAt(0).toUpperCase()+key.slice(1).replaceAll('_',' ')+': '+first.message;
    }
  }
  return error?.message??'Try again.';
}
