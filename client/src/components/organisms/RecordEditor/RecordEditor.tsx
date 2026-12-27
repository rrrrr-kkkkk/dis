import {Button} from '../../atoms/Button/Button';
import {Input} from '../../atoms/Input/Input';
import {Select} from '../../atoms/Select/Select';
import {DateTimeField} from '../../molecules/DateTimeField/DateTimeField';
import {FormField} from '../../molecules/FormField/FormField';
import {Icon} from '../../atoms/Icon/Icon';
import {dateLabel,recordSchema,versionDateLabel} from '../../../modules/records/recordSchema';
import type {useRecordEditor} from '../../../modules/records/useRecordEditor';
import type {RecordKind,RecordState} from '../../../types/records';
import styles from './RecordEditor.module.scss';
export function RecordEditor({kind,editor,onHistory,onState,onClose,actionBusy,projects=[]}:{kind:RecordKind;projects?:string[];editor:ReturnType<typeof useRecordEditor>;onHistory:()=>void;onClose:()=>void;onState:(state:RecordState)=>void;actionBusy:boolean}){
 const {draft,dirty,busy,message,change,save,conflict}=editor;
 const {record,data}=draft;
 const validation=recordSchema(kind).safeParse(data);
 const errors=validation.success?{}:validation.error.flatten().fieldErrors;
 const disabled=busy||actionBusy||Boolean(conflict);
 const inactive=record!==null&&record.state!=='active';
 const savedText=busy||draft.pending||message.startsWith('Not saved')?message||(draft.pending?'Not saved - retry the previous request.':'Saving.'):dirty?'Not saved':message||(record?'Saved':'Enter a title to create an item.');
 const hasActions=record!==null&&!inactive;
 const canAct=hasActions&&!disabled&&!dirty&&!draft.pending;
 const note=kind==='notes';
 return <section className={styles.editor} data-kind={kind} aria-label={note?'Note editor':'Task editor'}>
   <header className={styles.header}>
     <div className={styles.editorHeading}><h2>{note?(record?data.title||record.title:'New note'):(record?'Edit task':'New task')}</h2>{record&&<p>{note&&record.project&&<span className={styles.projectBadge}>{record.project}</span>} {note?`Edited ${versionDateLabel(record.updated_at)} · version ${record.version}`:`Version ${record.version} · ${dateLabel(record.updated_at)}`}</p>}</div>
     <Button variant="quiet" className={styles.close} disabled={disabled} aria-label="Close editor" onClick={onClose}>×</Button>
   </header>
     {note&&record&&!inactive&&<div className={styles.noteToolbar}>
       <span className={styles.saveIndicator} role="status" data-tone={busy?'pending':dirty||message.startsWith('Not saved')?'warning':'success'}>{savedText}</span>
       <div className={styles.noteActions}><Button variant="secondary" className={styles.smallButton} disabled={!canAct} onClick={onHistory}><Icon name="history" size={15}/> History ({record.version})</Button><Button variant="quiet" className={styles.smallButton} disabled={!canAct} onClick={()=>onState('archived')}>Archive</Button><Button variant="quiet" className={styles.smallButton} disabled={!canAct} onClick={()=>onState('trash')}><Icon name="trash-2" size={15}/> Trash</Button></div>
     </div>}

   {inactive?<div className={styles.body}><p>This item is {record.state==='trash'?'in Trash':'archived'}.</p><h3>{data.title}</h3><p className={styles.readonly}>{data.content}</p><Button disabled={disabled} onClick={()=>onState('active')}>Restore</Button></div>:
   <form className={styles.body} onSubmit={e=>{e.preventDefault();void save();}}>
     <FormField id="record-title" label="Title *" error={errors.title?.[0]}><Input id="record-title" value={data.title} maxLength={200} disabled={disabled} onChange={e=>change({...data,title:e.target.value})}/></FormField>
     {!note&&<div className={styles.due}><strong>Due</strong><DateTimeField id="record-due" value={data.due} disabled={disabled} error={errors.due?.[0]} onChange={due=>change({...data,due})}/>{errors.due?.[0]&&<span className={styles.fieldError} role="alert">{errors.due[0]}</span>}</div>}
     <div className={styles.fields}>
       <FormField id="record-project" label="Project" error={errors.project?.[0]}><Input id="record-project" list="record-project-options" value={data.project} maxLength={100} disabled={disabled} onChange={e=>change({...data,project:e.target.value})}/><datalist id="record-project-options">{projects.map(project=><option key={project} value={project}/>)}</datalist></FormField>
       {note?<Button variant="secondary" className={styles.pinButton} aria-pressed={data.pinned} disabled={disabled} onClick={()=>change({...data,pinned:!data.pinned})}><Icon name="pin" size={15}/> {data.pinned?'Unpin note':'Pin note'}</Button>:<FormField id="record-priority" label="Priority"><Select id="record-priority" value={data.priority} disabled={disabled} onChange={e=>change({...data,priority:e.target.value as typeof data.priority})}><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select></FormField>}
     </div>
     {!note&&<label className={styles.check}><input type="checkbox" checked={data.status==='done'} disabled={disabled} onChange={e=>change({...data,status:e.target.checked?'done':'open'})}/> Mark complete</label>}
     <FormField id="record-content" label={note?'Note text':'Notes'} hint={`${data.content.length} / ${note?20000:2000} characters`} error={errors.content?.[0]}><textarea id="record-content" className={note?styles.note:styles.task} value={data.content} maxLength={note?20000:2000} disabled={disabled} placeholder={note?'Write your note…':'Add details…'} onChange={e=>change({...data,content:e.target.value})}/></FormField>
     {!note&&record&&<div className={styles.taskActions}><Button variant="quiet" className={styles.smallButton} disabled={!canAct} onClick={()=>onState('archived')}>Archive</Button><Button variant="quiet" className={styles.smallButton} disabled={!canAct} onClick={()=>onState('trash')}><Icon name="trash-2" size={15}/> Trash</Button></div>}
     <div className={styles.footer}>
       {(!note||!record)&&<div className={styles.status} aria-live="polite" data-error={message.startsWith('Not saved')}>{savedText}</div>}
       <div className={styles.footerButtons}><Button variant="quiet" className={styles.smallButton} disabled={disabled} onClick={onClose}>Cancel</Button><Button type="submit" className={styles.save} disabled={disabled||(!draft.pending&&(!validation.success||(!dirty&&Boolean(record))))}>{draft.pending?'Try again':busy?'Saving…':'Save'}</Button></div>
     </div>
   </form>}
 </section>;
}
