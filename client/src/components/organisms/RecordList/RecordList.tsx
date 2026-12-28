import {Button} from '../../atoms/Button/Button';
import {Icon} from '../../atoms/Icon/Icon';
import {WindowedList} from '../WindowedList/WindowedList';
import {dateLabel,dueDayLabel,savedDayLabel} from '../../../modules/records/recordSchema';
import type {ItemRecord,RecordKind} from '../../../types/records';
import styles from './RecordList.module.scss';
function Marked({value,query}:{value:string;query:string}){
 if(!query.trim())return <>{value}</>;
 const low=value.toLocaleLowerCase(),needle=query.toLocaleLowerCase();
 const parts=[];let from=0,at=low.indexOf(needle);
 while(at>=0){parts.push(value.slice(from,at),<mark key={at}>{value.slice(at,at+query.length)}</mark>);from=at+query.length;at=low.indexOf(needle,from);}
 parts.push(value.slice(from));
 return <>{parts}</>;
}
function snippet(value:string,query:string){const at=query?value.toLocaleLowerCase().indexOf(query.toLocaleLowerCase()):-1;const start=Math.max(0,at-45);return (start?'…':'')+value.slice(start,start+140)+(value.length>start+140?'…':'');}
export function RecordList({kind,items,query,selected,onOpen,onRestore,onToggle,disabled}:{kind:RecordKind;items:ItemRecord[];query:string;selected:number|undefined;onOpen:(item:ItemRecord)=>void;onRestore:(item:ItemRecord)=>void;onToggle:(item:ItemRecord)=>void;disabled:boolean}){
 return <div className={styles.list}>
   {kind==='tasks'&&<div className={styles.head}><span>Task</span><span>Project</span><span>Due</span><span>Priority</span></div>}
   <WindowedList items={items} getKey={item=>item.id} rowHeight={kind==='tasks'?52:82} render={item=><div className={styles.row} data-kind={kind} data-active={selected===item.id} data-done={item.status==='done'}>
     {kind==='tasks'?<>
       <div className={styles.titleCell}>
         <button className={styles.check} disabled={disabled||item.state!=='active'} aria-label={item.status==='done'?'Mark open':'Mark done'} aria-pressed={item.status==='done'} onClick={()=>onToggle(item)}>{item.status==='done'?'✓':''}</button>
         <button className={styles.title} title={item.title} onClick={()=>onOpen(item)}><Marked value={item.title} query={query}/></button>
       </div>
       <span className={styles.project} title={item.project}>{item.project||'—'}</span>
       <span className={styles.due} title={item.due?dateLabel(item.due)+' IST':'No due date'} data-today={dueDayLabel(item.due)==='Today'&&item.status!=='done'}>{dueDayLabel(item.due)}</span>
       <span className={styles.priority} data-priority={item.priority}>{item.state==='active'?<><span className={styles.dot}/>{item.priority}</>:<Button variant="quiet" disabled={disabled} onClick={()=>onRestore(item)}>Restore</Button>}</span>
     </>:
     <><button className={styles.note} onClick={()=>onOpen(item)} title={item.title}><div className={styles.noteHeading}><strong>{item.pinned&&<Icon name="pin" size={14}/>}<Marked value={item.title} query={query}/></strong><small>{item.state==='trash'?'Deleted '+savedDayLabel(item.deleted_at):savedDayLabel(item.updated_at)}</small></div><span><Marked value={snippet(item.content,query)||'Empty note'} query={query}/></span><small>{item.project&&<Marked value={item.project} query={query}/>} {item.project&&item.tag?' · ':''}{item.tag&&<Marked value={item.tag} query={query}/>}</small></button>{item.state!=='active'&&<Button variant="quiet" disabled={disabled} onClick={()=>onRestore(item)}>Restore</Button>}</>}
   </div>}/>
 </div>;
}
