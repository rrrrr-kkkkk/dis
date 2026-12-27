import {useEffect,useState,useRef} from 'react';
import {AppShell} from '../../components/organisms/AppShell/AppShell';
import {Button} from '../../components/atoms/Button/Button';
import {Icon} from '../../components/atoms/Icon/Icon';
import {RecordFilters} from '../../components/molecules/RecordFilters/RecordFilters';
import {ConfirmDialog,type Confirmation} from '../../components/molecules/ConfirmDialog/ConfirmDialog';
import {Pagination} from '../../components/molecules/Pagination/Pagination';
import {RecordList} from '../../components/organisms/RecordList/RecordList';
import {NoteEditor} from '../../components/organisms/NoteEditor/NoteEditor';
import {RecordEditor} from '../../components/organisms/RecordEditor/RecordEditor';
import {RecordConflict} from '../../components/organisms/RecordConflict/RecordConflict';
import {NoteHistory} from '../../components/organisms/NoteHistory/NoteHistory';
import {useRecordsQuery,useRecordActionMutation,useWriteRecordMutation} from '../../modules/records/recordApi';
import {useRecordEditor} from '../../modules/records/useRecordEditor';
import {confirmedRecord,uncertainSave} from '../../modules/records/recordSaveSafety';
import {recordData,requestKey} from '../../modules/records/recordSchema';
import {useAppSelector} from '../../app/store';
import {friendlyError} from '../../app/apiSlice';
import {assetUrl} from '../../utils/assetLoader';
import type {ItemRecord,RecordAction,RecordFilters as Filters,RecordKind,RecordState,RecordWrite} from '../../types/records';
import styles from './RecordsPage.module.scss';

type Pending={type:'action';data:RecordAction}|{type:'write';data:RecordWrite};
function readPending(key:string):Pending|null{try{return JSON.parse(sessionStorage.getItem(key)??'null') as Pending|null;}catch{return null;}}
export function RecordsPage({kind}:{kind:RecordKind}){
 const address=useAppSelector(s=>s.global.connection?.address??'');
 const editor=useRecordEditor(kind,address);
 const title=kind==='tasks'?'Tasks':'Notes';
 const initial:Filters={kind,q:'',state:'active',status:'all',project:'',priority:'all',pinned:false,sort:kind==='tasks'?'due':'updated',direction:kind==='tasks'?'asc':'desc',page:1,limit:250};
 const [filters,setFilters]=useState(initial);
 const [search,setSearch]=useState('');
 const [history,setHistory]=useState(false);
 const [confirmation,setConfirmation]=useState<Confirmation|null>(null);
 const [actionNotice,setActionNotice]=useState('');
 const pendingKey=`lumi.action.${address}.${kind}`;
 const [pending,setPending]=useState<Pending|null>(()=>readPending(pendingKey));
 const [actionError,setActionError]=useState(pending?'A previous action was not confirmed. Retry it.':'');
 const [actionBusy,setActionBusy]=useState(false);
 const actionLock=useRef(false);
 const list=useRecordsQuery(filters);
 const [act]=useRecordActionMutation(),[write]=useWriteRecordMutation();
 const data=list.currentData;
 const changeFilters=(patch:Partial<Filters>)=>setFilters(f=>({...f,...patch,page:patch.page??1}));
 useEffect(()=>{const timer=setTimeout(()=>setFilters(f=>f.q===search.trim()?f:{...f,q:search.trim(),page:1}),300);return()=>clearTimeout(timer);},[search]);
 useEffect(()=>{if(data&&data.total>0&&filters.page>Math.ceil(data.total/filters.limit))setFilters(f=>({...f,page:Math.max(1,Math.ceil(data.total/f.limit))}));else if(data&&data.total===0&&filters.page!==1)setFilters(f=>({...f,page:1}));},[data,filters.page,filters.limit]);
 const persistPending=(value:Pending|null)=>{setPending(value);try{if(value)sessionStorage.setItem(pendingKey,JSON.stringify(value));else sessionStorage.removeItem(pendingKey);}catch{/* retry remains in memory */}};
 async function perform(operation:Pending){
   if(actionLock.current)return;
   actionLock.current=true;setActionBusy(true);setActionError('');setActionNotice('');persistPending(operation);
   try{
     const result=confirmedRecord(operation.type==='action'?await act(operation.data).unwrap():await write(operation.data).unwrap(),kind,operation.data.id);
     persistPending(null);
     if(editor.draft.record?.id===result.id&&!editor.dirty&&!editor.draft.pending)editor.accept(result);
     setHistory(false);
     if(operation.type==='action')setActionNotice(operation.data.restore_version?'Version restored as a new version.':operation.data.state==='trash'?'Moved to Trash.':operation.data.state==='archived'?'Archived.':'Restored.');
   }catch(error){
     const failure=friendlyError(error);
     if(failure?.code==='RECORD_CONFLICT'){
       persistPending(null);
       setActionError('This item changed elsewhere. The action was not applied. Review the latest version and try again.');
       if(editor.draft.record?.id===failure.details?.current?.id&&!editor.dirty&&failure.details?.current)editor.accept(failure.details.current);
       void list.refetch();
     }else{
       if(!uncertainSave(failure))persistPending(null);
       setActionError(failure?.message??'The action was not confirmed.');
     }
   }finally{actionLock.current=false;setActionBusy(false);}
 }
 const changeState=(item:ItemRecord,state:RecordState)=>{
   const apply=()=>void perform({type:'action',data:{kind,id:item.id,version:item.version,request_key:requestKey(),state}});
   if(state==='trash'){setConfirmation({title:'Move to Trash?',description:'You can restore this item for 30 days before it is permanently removed.',confirmLabel:'Move to Trash',danger:true,onConfirm:apply});return;}
   apply();
 };
 const restoreVersion=(version:number,currentVersion:number)=>{
   const record=editor.draft.record;
   if(record)setConfirmation({title:`Restore version ${version}?`,description:'This creates a new version with the selected content. Your existing history is preserved.',confirmLabel:'Restore version',onConfirm:()=>void perform({type:'action',data:{kind,id:record.id,version:currentVersion,request_key:requestKey(),restore_version:version}})});
 };
 const switchEditor=(apply:()=>void)=>{
   if(editor.busy||actionBusy||pending)return;
   if(editor.draft.pending){setActionError('A save has not been confirmed. Retry the same request before leaving this draft.');return;}
   if(editor.draft.open&&(editor.dirty||editor.conflict)){setConfirmation({title:'Discard unsaved changes?',description:'Your changes have not reached the backend. Discard them or keep editing.',confirmLabel:'Discard changes',danger:true,onConfirm:apply});return;}
   apply();
 };
 const open=(item:ItemRecord|null)=>{if(item&&editor.draft.record?.id===item.id&&editor.draft.open){if(!editor.dirty&&!editor.busy&&!editor.draft.pending&&!editor.conflict&&item.version>editor.draft.record.version)editor.accept(item);return;}switchEditor(()=>{editor.open(item);setHistory(false);setActionError('');});};
 const close=()=>switchEditor(()=>{editor.close();setHistory(false);setActionError('');});
 const illustration=assetUrl('illustrations',list.isError?'ill-error.svg':'ill-empty-list.svg');
 const blocked=actionBusy||Boolean(pending)||editor.busy||Boolean(editor.conflict);
 return <AppShell title={title} extraCommands={[{label:'New '+(kind==='tasks'?'task':'note'),description:'Create a new item',icon:'plus',run:()=>open(null)}]}>

   {confirmation&&<ConfirmDialog confirmation={{...confirmation,onConfirm:()=>{setConfirmation(null);confirmation.onConfirm();}}} onCancel={()=>setConfirmation(null)}/>}
   {actionNotice&&<div className={styles.noticeBanner} role="status">{actionNotice}<Button variant="quiet" aria-label="Dismiss message" onClick={()=>setActionNotice('')}>×</Button></div>}
   {actionError&&<div className={styles.error} role="alert">{actionError} {pending&&<Button disabled={actionBusy} variant="secondary" onClick={()=>void perform(pending)}>Retry same request</Button>}</div>}
   {editor.conflict&&<RecordConflict key={editor.conflict.version} message={editor.message} mine={editor.draft.data} base={editor.draft.record} theirs={editor.conflict} onMine={()=>void editor.save({record:editor.conflict!,data:editor.draft.data})} onTheirs={()=>{editor.takeTheirs();void list.refetch();}} onCombine={value=>void editor.save({record:editor.conflict!,data:value})}/>}
   {history&&editor.draft.record?<NoteHistory record={editor.draft.record} onClose={()=>setHistory(false)} onRestore={restoreVersion} busy={blocked}/>:<div className={styles.layout} data-editor={editor.draft.open} data-kind={kind}>
     <section className={styles.list} aria-label={title+' list'}>
       <div className={styles.heading}><div><h1>{title}</h1><p>{data?`${data.view_count} ${kind}${kind==='tasks'&&filters.state==='active'?` · ${data.open_count} open`:''}`:'Your local records'}</p></div><Button className={styles.newButton} disabled={blocked} onClick={()=>open(null)}>{assetUrl('icons','plus.svg')?<Icon name="plus" size={16}/>:<span aria-hidden="true">+</span>} New {kind==='tasks'?'task':'note'}</Button></div>
       <RecordFilters filters={filters} search={search} onSearch={setSearch} set={changeFilters} projects={list.data?.projects??[]} counts={list.data?.counts}/>
       {filters.state==='trash'&&<p className={styles.notice}>Items are removed for good after 30 days.</p>}
       {list.isFetching&&<p className={styles.notice} role="status">Loading {kind}…</p>}
       {list.isError&&<div className={styles.empty} role="alert">{illustration&&<img src={illustration} alt=""/>}<h3>Could not load {kind}</h3><p>{friendlyError(list.error)?.message}</p><Button variant="secondary" onClick={()=>void list.refetch()}>Try again</Button></div>}
       {!list.isError&&data&&<>{filters.q&&<p className={styles.notice}>{data.total} results for “{filters.q}” · searched by your backend</p>}{data.items.length?<RecordList key={JSON.stringify(filters)} kind={kind} items={data.items} query={filters.q} selected={editor.draft.record?.id} onOpen={open} onRestore={item=>changeState(item,'active')} onToggle={item=>void perform({type:'write',data:{kind,id:item.id,version:item.version,request_key:requestKey(),data:{...recordData(item),status:item.status==='open'?'done':'open'}}})} disabled={blocked||editor.dirty||Boolean(editor.draft.pending)}/>:<div className={styles.empty}>{illustration&&<img src={illustration} alt=""/>}<h3>{filters.q?'No matching results':filters.state==='active'?`No ${kind} found`:'Nothing here yet'}</h3><p>{filters.q?'Try a different search.':filters.state==='active'?'Create an item or adjust your filters.':'Restorable items will appear here.'}</p>{filters.state==='active'&&<Button disabled={blocked} onClick={()=>open(null)}>New {kind==='tasks'?'task':'note'}</Button>}</div>}<Pagination page={filters.page} limit={filters.limit} total={data.total} onPage={page=>changeFilters({page})}/></>}
     </section>
     {editor.draft.open&&(kind==='notes'?<NoteEditor key={editor.draft.record?.id??'new-note'} projects={list.data?.projects??[]} editor={editor} onClose={close} actionBusy={actionBusy||Boolean(pending)} onHistory={()=>setHistory(true)} onState={state=>{if(editor.draft.record)changeState(editor.draft.record,state);}}/>:<RecordEditor kind={kind} projects={list.data?.projects??[]} editor={editor} onClose={close} actionBusy={actionBusy||Boolean(pending)} onHistory={()=>setHistory(true)} onState={state=>{if(editor.draft.record)changeState(editor.draft.record,state);}}/>)}
   </div>}
 </AppShell>;
}
