import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Button} from '../../atoms/Button/Button';
import {Icon} from '../../atoms/Icon/Icon';
import {assetUrl} from '../../../utils/assetLoader';
import {recordSchema,versionDateLabel,dateLabel} from '../../../modules/records/recordSchema';
import type {useRecordEditor} from '../../../modules/records/useRecordEditor';
import type {RecordState} from '../../../types/records';
import styles from './NoteEditor.module.scss';

function NoteDocument({value}:{value:string}){
  const lines=value.split('\n');
  const blocks:React.ReactNode[]=[];
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    const heading=line.match(/^#{1,3}\s+(.+)$/);
    if(heading){blocks.push(<h4 key={i}>{heading[1]}</h4>);continue;}
    if(/^\d+\.\s+/.test(line)){
      const start=i;
      const items=[];
      while(i<lines.length&&/^\d+\.\s+/.test(lines[i])){
        items.push(<li key={i}>{lines[i].replace(/^\d+\.\s+/,'')}</li>);i++;
      }
      blocks.push(<ol key={start} start={Number(lines[start].match(/^\d+/)?.[0]??1)}>{items}</ol>);
      i--;continue;
    }
    blocks.push(line?<p key={i}>{line}</p>:<div key={i} className={styles.blank}/>);
  }
  return <>{blocks}</>;
}

export function NoteEditor({editor,projects,onHistory,onState,onClose,actionBusy}:{editor:ReturnType<typeof useRecordEditor>;projects:string[];onHistory:()=>void;onState:(state:RecordState)=>void;onClose:()=>void;actionBusy:boolean}){
  const {draft,dirty,busy,message,change,save,conflict}=editor;
  const {record,data}=draft;
  const inactive=Boolean(record&&record.state!=='active');
  const locked=actionBusy||Boolean(conflict)||inactive;
  const canAct=Boolean(record&&!locked&&!busy&&!dirty&&!draft.pending);
  const validation=recordSchema('notes').safeParse(data);
  const errors=validation.success?{}:validation.error.flatten().fieldErrors;
  const [editing,setEditing]=useState(!record);
  const contentRef=useRef<HTMLTextAreaElement>(null);
  const focusRequested=useRef(false);
  useEffect(()=>{
    if(editing&&focusRequested.current){contentRef.current?.focus();focusRequested.current=false;}
  },[editing]);
  useLayoutEffect(()=>{
    const input=contentRef.current;
    if(input&&editing){input.style.height='auto';input.style.height=Math.max(220,input.scrollHeight+2)+'px';}
  },[data.content,editing]);
  const startEditing=()=>{if(!locked){focusRequested.current=true;setEditing(true);}};
  const status=busy?message||'Saving...':draft.pending||message.startsWith('Not saved')?message||'Not saved - retry':dirty?'Unsaved changes':record?message||'Saved':'New note';
  const tone=busy?'pending':dirty||draft.pending||message.startsWith('Not saved')?'warning':record?'success':'pending';
  const canSave=!busy&&!locked&&(Boolean(draft.pending)||validation.success&&(!record||dirty));
  const saveNote=()=>{if(!canSave)return;void save();setEditing(false);};
  return <section className={styles.editor} aria-label="Note editor">
    <form onSubmit={e=>e.preventDefault()}>
      <header className={styles.header}>
        <input className={styles.title} aria-label="Title *" placeholder="New note" value={data.title} disabled={locked} maxLength={200} aria-invalid={Boolean(errors.title)} onChange={e=>change({...data,title:e.target.value})}/>
        <div className={styles.toolbar}>
          <span className={styles.status} role="status" title={status} data-tone={tone}>{!busy&&!dirty&&record&&message.startsWith('Saved')?'Saved just now':status}</span>
          {record&&!inactive&&<><Button variant="secondary" disabled={!canAct} onClick={onHistory}><Icon name="history" size={15}/> History ({record.version})</Button>
            <Button variant="quiet" disabled={!canAct} aria-label="Trash" title="Move to Trash" onClick={()=>onState('trash')}><Icon name="trash-2" size={16}/>{!assetUrl('icons','trash-2.svg')&&'Trash'}</Button></>}
          <Button variant="quiet" disabled={busy||actionBusy||Boolean(conflict)} className={styles.close} aria-label="Close editor" onClick={onClose}>×</Button>
        </div>
      </header>
      {errors.title&&<p className={styles.error} role="alert">{errors.title[0]}</p>}
      <div className={styles.metadata}>
        <div className={styles.badges}>
          <input aria-label="Project" title="Project" className={styles.project} list="note-project-options" placeholder="Add project" maxLength={100} size={Math.max(10,Math.min(data.project.length+2,24))} value={data.project} disabled={locked} aria-invalid={Boolean(errors.project)} onChange={e=>change({...data,project:e.target.value})}/>
          <datalist id="note-project-options">{projects.map(project=><option key={project} value={project}/>)}</datalist>
          <input aria-label="Tag" title="Tag" className={styles.tag} placeholder="Add tag" maxLength={100} size={Math.max(8,Math.min(data.tag.length+2,24))} value={data.tag} disabled={locked} aria-invalid={Boolean(errors.tag)} onChange={e=>change({...data,tag:e.target.value})}/>
          {!inactive&&<Button className={styles.pin} variant="quiet" aria-pressed={data.pinned} disabled={locked} aria-label={data.pinned?'Unpin note':'Pin note'} title={data.pinned?'Unpin note':'Pin note'} onClick={()=>change({...data,pinned:!data.pinned})}><Icon name="pin" size={14}/>{!assetUrl('icons','pin.svg')&&(data.pinned?'Unpin':'Pin')}</Button>}
        </div>
        {record&&<span className={styles.timestamp} title={dateLabel(record.updated_at)}>Edited {versionDateLabel(record.updated_at)} · version {record.version}</span>}
      </div>
      {(errors.project||errors.tag)&&<p className={styles.error} role="alert">{errors.project?.[0]??errors.tag?.[0]}</p>}
      {inactive?<><p className={styles.inactive}>This note is {record?.state==='trash'?'in Trash':'archived'}.</p><div className={styles.document}><NoteDocument value={data.content}/></div></>:
        editing?<><textarea ref={contentRef} className={styles.documentInput} aria-label="Note text" placeholder="Write your note..." aria-invalid={Boolean(errors.content)} value={data.content} maxLength={20000} disabled={locked} onChange={e=>change({...data,content:e.target.value})} onBlur={event=>{if(!event.currentTarget.form?.contains(event.relatedTarget))setEditing(false);}}/><p className={styles.hint}>Use # for headings and 1. for numbered steps.</p></>:
        <div className={styles.document} role="button" tabIndex={locked?-1:0} aria-label="Edit note text" aria-disabled={locked} onClick={startEditing} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();startEditing();}}}>{data.content?<NoteDocument value={data.content}/>:<p className={styles.placeholder}>Write your note...</p>}</div>}
      {errors.content&&<p className={styles.error} role="alert">{errors.content[0]}</p>}
      <footer className={styles.footer}>
        <span className={styles.hint}>{data.content.length} / 20000 characters</span>
        <div className={styles.footerActions}>
          {inactive?<Button disabled={actionBusy||busy} onClick={()=>onState('active')}>Restore</Button>:<>
            {record&&<Button variant="quiet" disabled={!canAct} onClick={()=>onState('archived')}>Archive</Button>}
            {!record&&<Button variant="quiet" disabled={busy||locked} onClick={onClose}>Cancel</Button>}
            {<Button disabled={!canSave} onClick={saveNote}>{busy?'Saving...':draft.pending?'Try again':'Save'}</Button>}
          </>}
        </div>
      </footer>
    </form>
  </section>;
}
