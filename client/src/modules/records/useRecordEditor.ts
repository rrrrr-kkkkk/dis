import {useCallback,useEffect,useRef,useState} from 'react';
import type {ItemRecord,RecordInput,RecordKind,RecordWrite} from '../../types/records';
import {friendlyError} from '../../app/apiSlice';
import {confirmedRecord,saveFailureMessage,uncertainSave} from './recordSaveSafety';
import {useWriteRecordMutation} from './recordApi';
import {emptyRecord,recordData,recordSchema,requestKey,sameData} from './recordSchema';
interface Draft {record:ItemRecord|null; data:RecordInput; pending?:RecordWrite; conflict?:ItemRecord; open:boolean}
function readDraft(key:string):Draft {
  try {const raw=sessionStorage.getItem(key);if(raw){const saved=JSON.parse(raw) as Draft;return {...saved,data:{...saved.data,tag:saved.data.tag??''}};}}catch{/* memory fallback */}
  return {record:null,data:emptyRecord,open:false};
}
export function useRecordEditor(kind:RecordKind,address:string) {
  const storageKey=`lumi.draft.${address}.${kind}`;
  const [draft,setDraft]=useState(()=>readDraft(storageKey));
  const [message,setMessage]=useState(draft.pending?'Not saved — retry the previous request.':'');
  const [busy,setBusy]=useState(false);
  const conflict=draft.conflict??null;
  const [write]=useWriteRecordMutation();
  const latest=useRef(draft);
  const lock=useRef(false);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const dirty=!sameData(draft.data,draft.record?recordData(draft.record):emptyRecord);
  const store=useCallback((next:Draft)=>{
    if(!mounted.current)return;
    latest.current=next;
    setDraft(next);
    try {if(next.open)sessionStorage.setItem(storageKey,JSON.stringify(next));else sessionStorage.removeItem(storageKey);}catch{/* draft remains in memory */}
  },[storageKey]);
  const open=(record:ItemRecord|null)=>{
    if(lock.current)return;

    setMessage('');store({record,data:record?recordData(record):{...emptyRecord},open:true});
  };
  const close=()=>{
    if(lock.current)return;

    setMessage('');store({record:null,data:{...emptyRecord},open:false});
  };
  const change=(data:RecordInput)=>{const current=latest.current;store({...current,data});if(!current.pending&&!current.conflict)setMessage('');};
  const save=useCallback(async (override?:{record:ItemRecord;data:RecordInput})=>{
    if(lock.current)return;
    const current=latest.current;
    const source=override?{...current,record:override.record,data:override.data,pending:undefined,conflict:undefined}:current;
    const checked=recordSchema(kind).safeParse(source.data);
    if(!source.pending&&!checked.success){setMessage('Not saved - '+checked.error.issues[0].message);return;}
    // Ignore duplicate Save clicks for data that is already saved.
    if(!override&&!source.pending&&source.record&&checked.success&&sameData(checked.data,recordData(source.record))){
      store({...source,data:recordData(source.record)});setMessage('Saved - reached the backend');return;
    }
    const pending=source.pending??{kind,id:source.record?.id,version:source.record?.version,request_key:requestKey(),data:checked.success?checked.data:source.data};
    lock.current=true;setBusy(true);
    store({...source,pending,conflict:undefined});
    try {
      for(let attempt=1;attempt<=3;attempt++){
        if(!mounted.current)return;
        setMessage(attempt===1?'Saving…':`Retrying ${attempt} of 3 — same request`);
        try {
          const saved=confirmedRecord(await write(pending).unwrap(),kind,pending.id);
          if(!mounted.current)return;
          const local=latest.current.data;
          const unchanged=sameData(local,source.data);
          const data=unchanged&&(!source.pending||(checked.success&&sameData(checked.data,pending.data)))?recordData(saved):local;
          store({record:saved,data,open:true});setMessage('Saved — reached the backend');return;
        }catch(error){
          if(!mounted.current)return;
          const failure=friendlyError(error);
          if(failure?.code==='RECORD_CONFLICT'&&failure.details?.current){
            store({...source,data:latest.current.data,pending:undefined,conflict:failure.details.current});setMessage('Not saved — changed elsewhere');return;
          }
          if(['TIMEOUT','UNREACHABLE','DATABASE_ERROR'].includes(failure?.code??'')&&attempt<3){await new Promise(resolve=>setTimeout(resolve,attempt*600));continue;}
          const uncertain=uncertainSave(failure);
          store({...source,data:latest.current.data,pending:uncertain?pending:undefined});setMessage('Not saved — '+saveFailureMessage(failure));return;
        }
      }
    }finally{lock.current=false;if(mounted.current)setBusy(false);}
  },[kind,store,write]);
  useEffect(()=>{
    if(!dirty&&!draft.pending)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);
  },[dirty,draft.pending]);
  const takeTheirs=()=>{if(conflict){store({record:conflict,data:recordData(conflict),open:true});setMessage('Using the saved version');}};
  const accept=(record:ItemRecord)=>{store({record,data:recordData(record),open:true});setMessage('Saved — reached the backend');};
  return {draft,dirty,busy,message,conflict,open,close,change,save,takeTheirs,accept};
}
