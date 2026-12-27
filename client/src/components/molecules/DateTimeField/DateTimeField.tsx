import {Input} from '../../atoms/Input/Input';
import {Button} from '../../atoms/Button/Button';
import {Icon} from '../../atoms/Icon/Icon';
import {dateLabel,recordSchema,emptyRecord} from '../../../modules/records/recordSchema';
import styles from './DateTimeField.module.scss';

export function DateTimeField({id,value,disabled,onChange,error}:{id:string;value:string|null;disabled?:boolean;onChange:(value:string|null)=>void;error?:string}){
  const [date='',time='']=(value??'').split('T');
  const valid=value!==null&&recordSchema('tasks').safeParse({...emptyRecord,title:'Due',due:value}).success;
  const description=id+'-hint';
  return <div className={styles.field}>
    <div className={styles.controls}>
      <div className={styles.part}>
        <label htmlFor={id}>Date</label>
        <Input id={id} type="date" value={date} disabled={disabled} aria-label="Due date" aria-invalid={Boolean(error)} aria-describedby={description}
          onChange={event=>onChange(event.target.value?`${event.target.value}T${time}`:null)}/>
      </div>
      <div className={styles.part}>
        <label htmlFor={id+'-time'}>Time (IST)</label>
        <Input id={id+'-time'} type="time" value={time.slice(0,5)} disabled={disabled||!date} aria-label="Due time (IST)" aria-invalid={Boolean(error)} aria-describedby={description}
          onChange={event=>onChange(`${date}T${event.target.value}`)}/>
      </div>
    </div>
    <div className={styles.summary}>
      <span id={description}>{valid?dateLabel(value)+' IST':date?'Select a time to set the due date.':'Optional · select a calendar date and time.'}</span>
      {value!==null&&<Button variant="quiet" disabled={disabled} onClick={()=>onChange(null)} aria-label="Clear due date"><Icon name="x" size={14}/> Clear</Button>}
    </div>
  </div>;
}
