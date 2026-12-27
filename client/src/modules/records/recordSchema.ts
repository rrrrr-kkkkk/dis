import {z} from 'zod';
import type {ItemRecord,RecordInput,RecordKind} from '../../types/records';
export const emptyRecord:RecordInput={title:'',content:'',project:'',due:null,priority:'medium',status:'open',pinned:false,tag:''};
export function recordData(record:ItemRecord):RecordInput {
  const {title,content,project,due,priority,status,pinned,tag}=record;
  return {title,content,project,due,priority,status,pinned,tag:tag??''};
}
export function recordSchema(kind:RecordKind) {
  return z.object({
    title:z.string().trim().min(1,'Enter a title.').max(200,'Use at most 200 characters.'),
    content:z.string().max(kind==='tasks'?2000:20000,'Notes exceed the character limit.'),
    project:z.string().trim().max(100,'Use at most 100 characters.'),
    due:z.string().refine(value=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(value)&&z.string().datetime({local:true}).safeParse(value.length===16?value+':00':value).success,'Enter a valid local date and time.').nullable(),
    priority:z.enum(['low','medium','high']), status:z.enum(['open','done']), pinned:z.boolean(), tag:z.string().trim().max(100,'Use at most 100 characters.').default(''),
  });
}
export function requestKey(){return crypto.randomUUID();}
export function sameData(a:RecordInput,b:RecordInput){return JSON.stringify({...a,tag:a.tag??''})===JSON.stringify({...b,tag:b.tag??''});}
const IST='Asia/Kolkata';
function instant(value:string){
 const parsed=new Date(value.endsWith('Z')||/[+-]\d\d:\d\d$/.test(value)?value:value+'+05:30');
 return Number.isNaN(parsed.getTime())?null:parsed;
}
function calendarDay(date:Date){
 const parts=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'numeric',day:'numeric',timeZone:IST}).formatToParts(date);
 const part=(type:string)=>Number(parts.find(p=>p.type===type)?.value);
 return Date.UTC(part('year'),part('month')-1,part('day'))/86400000;
}
export function dateLabel(value:string|null){
 const date=value?instant(value):null;
 return date?new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:IST}).format(date):'-';
}
export function savedDayLabel(value:string|null,now=new Date()){
 const date=value?instant(value):null;
 if(!date)return '-';
 const age=calendarDay(now)-calendarDay(date);
 if(age===0)return 'Today';
 if(age>0&&age<7)return new Intl.DateTimeFormat('en-GB',{weekday:'short',timeZone:IST}).format(date);
 return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',...(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:IST}).format(now)!==new Intl.DateTimeFormat('en',{year:'numeric',timeZone:IST}).format(date)?{year:'numeric'}:{}),timeZone:IST}).format(date);
}
export function versionDateLabel(value:string,now=new Date()){
 const date=instant(value);
 if(!date)return '-';
 return savedDayLabel(value,now)+' '+new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:IST}).format(date);
}
// Task due values are local IST, while saved timestamps contain an offset.
export function dueDayLabel(value:string|null,now=new Date()){
 const date=value?instant(value):null;
 if(!date)return '—';
 const day=calendarDay(date)-calendarDay(now);
 if(day===0)return 'Today';
 if(day===1)return 'Tomorrow';
 return new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:IST}).format(date);
}
