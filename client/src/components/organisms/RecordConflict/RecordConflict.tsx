import {useEffect,useRef,useState} from 'react';
import type {ItemRecord,RecordInput} from '../../../types/records';
import {Button} from '../../atoms/Button/Button';
import {Icon} from '../../atoms/Icon/Icon';
import {recordData,recordSchema,versionDateLabel} from '../../../modules/records/recordSchema';
import {suggestMerge} from '../../../modules/records/recordMerge';
import styles from './RecordConflict.module.scss';

const labels:Record<keyof RecordInput,string>={title:'Title',content:'Text',project:'Project',due:'Due',priority:'Priority',status:'Status',pinned:'Pinned',tag:'Tag'};

export function RecordConflict({mine,base,theirs,onMine,onTheirs,onCombine,message}:{mine:RecordInput;base:ItemRecord|null;theirs:ItemRecord;onMine:()=>void;onTheirs:()=>void;onCombine:(data:RecordInput)=>void;message?:string}){
 const dialog=useRef<HTMLDialogElement>(null);
 const other=recordData(theirs);
 const suggestion=suggestMerge(base?recordData(base):null,mine,other);
 const [combined,setCombined]=useState(suggestion.data);
 const [combining,setCombining]=useState(false);
 const keys:(keyof RecordInput)[]=theirs.kind==='notes'?['title','project','tag','pinned','content']:['title','project','due','priority','status','content'];
 const differences=keys.filter(k=>mine[k]!==other[k]);
 const checked=recordSchema(theirs.kind).safeParse(combined);
 const inactive=theirs.state!=='active';
 useEffect(()=>{
   const node=dialog.current;
   if(!node)return;
   const previous=document.activeElement;
   if(typeof node.showModal==='function')node.showModal();else node.setAttribute('open','');
   return()=>{if(node.open){if(typeof node.close==='function')node.close();else node.removeAttribute('open');}if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};
 },[]);
 return <dialog ref={dialog} className={styles.dialog} aria-labelledby="conflict-title" aria-describedby="conflict-description" onCancel={e=>e.preventDefault()}>
   <div className={styles.panel}>
    <header><Icon name="refresh-cw" size={22}/><h2 id="conflict-title">This {theirs.kind==='notes'?'note':'task'} changed somewhere else</h2></header>
    <p id="conflict-description">You edited version {base?.version??'unknown'}. While you were editing, version {theirs.version} was saved. Choose what to keep.</p>
    <div className={styles.columns}>
      <div><h3>Yours <span>v{base?.version??'?'} · not saved</span></h3>{keys.filter(k=>k==='content'||differences.includes(k)).map(k=><p key={k} data-different={mine[k]!==other[k]}><strong>{labels[k]}: </strong>{String(mine[k]??'-')}</p>)}</div>
      <div><h3>Elsewhere <span>v{theirs.version} · saved {versionDateLabel(theirs.updated_at)}</span></h3>{keys.filter(k=>k==='content'||differences.includes(k)).map(k=><p key={k} data-different={mine[k]!==other[k]}><strong>{labels[k]}: </strong>{String(other[k]??'-')}</p>)}</div>
    </div>
    {inactive?<p className={styles.warning}>The latest item is {theirs.state==='trash'?'in Trash':'archived'}. Copy any draft text you need before accepting the saved version. Restore the item before editing again.</p>:<div className={styles.merge}>
      <div className={styles.mergeHeading}><h3>Combined result</h3><span className={styles.review}>{suggestion.unresolved?suggestion.unresolved+' to check':'Review before saving'}</span></div>
      {combining&&differences.filter(k=>k!=='content').map(k=><label key={k}><input type="checkbox" checked={combined[k]===other[k]} onChange={e=>setCombined({...combined,[k]:e.target.checked?other[k]:mine[k]})}/> Use their {labels[k].toLowerCase()}</label>)}
      {combining?<><label htmlFor="combined">Combined text</label><textarea id="combined" value={combined.content} onChange={e=>setCombined({...combined,content:e.target.value})}/><div className={styles.actions}><Button variant="quiet" onClick={()=>setCombined({...combined,content:mine.content})}>Use my text</Button><Button variant="quiet" onClick={()=>setCombined({...combined,content:other.content})}>Use their text</Button></div>{!checked.success&&<p className={styles.warning}>{checked.error.issues[0].message}</p>}</>:<p className={styles.preview}>{combined.content||'Empty text'}</p>}
    </div>}
    {message&&<p className={styles.warning} role="status">{message}</p>}
    <div className={styles.actions}><Button variant="secondary" disabled={inactive} onClick={onMine}>Keep mine</Button><Button variant="secondary" onClick={onTheirs}>Take theirs</Button><Button disabled={inactive||(combining&&!checked.success)} onClick={()=>combining?onCombine(combined):setCombining(true)}>{combining?'Save combined result':'Combine'}</Button></div>
   </div>
 </dialog>;
}
