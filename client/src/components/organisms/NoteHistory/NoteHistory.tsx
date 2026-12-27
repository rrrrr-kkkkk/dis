import {useState} from 'react';
import {useNoteHistoryQuery} from '../../../modules/records/recordApi';
import {dateLabel,versionDateLabel} from '../../../modules/records/recordSchema';
import {lineDiff} from '../../../modules/records/lineDiff';
import {Icon} from '../../atoms/Icon/Icon';
import {Button} from '../../atoms/Button/Button';
import {Select} from '../../atoms/Select/Select';
import type {ItemRecord} from '../../../types/records';
import styles from './NoteHistory.module.scss';

export function NoteHistory({record,onClose,onRestore,busy}:{record:ItemRecord;onClose:()=>void;onRestore:(version:number,currentVersion:number)=>void;busy:boolean}){
 const query=useNoteHistoryQuery(record.id,{refetchOnMountOrArgChange:true});
 const [left,setLeft]=useState<number|null>(null);
 const [right,setRight]=useState<number|null>(null);
 const versions=[...(query.currentData??[])].sort((a,b)=>b.version-a.version);
 const current=versions[0]?.version;
 const a=versions.find(v=>v.version===left)??versions[1]??versions[0];
 const b=versions.find(v=>v.version===right)??versions[0];
 const diff=a&&b?lineDiff(a.data.content,b.data.content):null;
 return <section className={styles.panel} aria-label="Note history">
   <header><div><h2>Note history</h2><p>{record.title}</p></div><Button variant="secondary" onClick={onClose}><Icon name="arrow-left" size={16}/> Back to note</Button></header>
   {query.isLoading?<p role="status">Loading versions.</p>:query.isError?<div role="alert">Could not load history. <Button onClick={()=>void query.refetch()}>Retry</Button></div>:a&&b&&diff&&current!==undefined?<div className={styles.layout}>
     <aside><h3>Versions</h3>{versions.map(v=><button key={v.version} title={dateLabel(v.created_at)} className={styles.version} onClick={()=>setLeft(v.version)} aria-pressed={a.version===v.version}>
       <span className={styles.versionTop}><strong>v{v.version}</strong>{v.version===current&&<span className={styles.current}>Current</span>}</span>
       <span className={styles.versionDate}>{versionDateLabel(v.created_at)}</span>
     </button>)}</aside>
     <div className={styles.compare}>
       <div className={styles.controls}><span className={styles.compareLabel}>Compare</span>
         <Select aria-label="Older version" value={a.version} onChange={e=>setLeft(Number(e.target.value))}>{versions.map(v=><option key={v.version} value={v.version}>v{v.version} · {versionDateLabel(v.created_at)}{v.version===current?' (current)':''}</option>)}</Select>
         <Icon name="arrow-right" size={16}/>
         <Select aria-label="Compare version" value={b.version} onChange={e=>setRight(Number(e.target.value))}>{versions.map(v=><option key={v.version} value={v.version}>v{v.version} · {versionDateLabel(v.created_at)}{v.version===current?' (current)':''}</option>)}</Select>
         <Button disabled={busy||query.isFetching||a.version===current} onClick={()=>onRestore(a.version,current)}><Icon name="history" size={16}/> Restore v{a.version}</Button>
       </div>
       <p className={styles.summary}><span className={styles.addCount}>+{diff.added} added</span> · <span className={styles.removeCount}>-{diff.removed} removed</span></p>
       <div className={styles.columns}>
         <div><h3>v{a.version} · {a.data.title}</h3><p>Project: {a.data.project||'-'} · Tag: {a.data.tag||'-'} · {a.data.pinned?'Pinned':'Not pinned'}</p>{diff.left.map((l,i)=><div key={i} className={l.changed?styles.removed:styles.line}>{l.changed?'- ':'  '}{l.text||' '}</div>)}</div>
         <div><h3>v{b.version} · {b.data.title}</h3><p>Project: {b.data.project||'-'} · Tag: {b.data.tag||'-'} · {b.data.pinned?'Pinned':'Not pinned'}</p>{diff.right.map((l,i)=><div key={i} className={l.changed?styles.added:styles.line}>{l.changed?'+ ':'  '}{l.text||' '}</div>)}</div>
       </div>
       <p className={styles.hint}>Restoring makes a new version (v{current+1}) with the old text. Nothing is deleted from the history.</p>
     </div>
   </div>:<p>No versions available.</p>}
 </section>;
}
