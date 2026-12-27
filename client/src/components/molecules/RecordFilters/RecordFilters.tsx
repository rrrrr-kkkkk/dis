import {Input} from '../../atoms/Input/Input';
import {Select} from '../../atoms/Select/Select';
import {Button} from '../../atoms/Button/Button';
import {Icon} from '../../atoms/Icon/Icon';
import {assetUrl} from '../../../utils/assetLoader';
import type {RecordFilters as Filters,RecordCounts} from '../../../types/records';
import styles from './RecordFilters.module.scss';

export function RecordFilters({filters,search,onSearch,set,projects,counts}:{filters:Filters;search:string;onSearch:(v:string)=>void;set:(v:Partial<Filters>)=>void;projects:string[];counts?:RecordCounts}) {
  const tasks=filters.kind==='tasks';
  const searchIcon=assetUrl('icons','search.svg');
  const sortIcon=filters.direction==='asc'?'arrow-up':'arrow-down';
  const filter=(status:Filters['status'],label:string)=><Button key={status} variant="quiet" className={styles.chip} aria-pressed={filters.state==='active'&&filters.status===status&&!filters.pinned} onClick={()=>set({state:'active',status,pinned:false})}>{label}</Button>;
  return <div className={styles.filters}>
    <div className={styles.search} data-icon={Boolean(searchIcon)}>
      {searchIcon&&<Icon name="search" size={16}/>}
      <Input aria-label="Search records" placeholder={`Search ${filters.kind}…`} value={search} maxLength={200} onChange={e=>onSearch(e.target.value)}/>
    </div>
    <div className={styles.tabs} aria-label={tasks?'Task filters':'Note filters'}>
      {filter('all',!tasks&&counts?`All ${counts.active}`:'All')}
      {tasks?<>{filter('open','Open')}{filter('today','Due today')}{filter('done','Done')}</>:
        <Button variant="quiet" className={styles.chip} aria-pressed={filters.state==='active'&&filters.pinned} onClick={()=>set({state:'active',status:'all',pinned:true})}>{counts?`Pinned ${counts.pinned}`:'Pinned'}</Button>}
      {(['archived','trash'] as const).map(state=><Button key={state} variant="quiet" className={styles.chip} aria-pressed={filters.state===state} onClick={()=>set({state,status:'all',pinned:false})}>{state==='archived'?'Archived':'Trash'}{!tasks&&counts?` ${counts[state]}`:''}</Button>)}
    </div>
    <div className={styles.options} data-kind={filters.kind}>
      <Select aria-label="Project" value={filters.project} onChange={e=>set({project:e.target.value})}><option value="">Project: All</option>{projects.map(p=><option key={p}>{p}</option>)}</Select>
      {tasks&&<Select aria-label="Filter by priority" value={filters.priority} onChange={e=>set({priority:e.target.value as Filters['priority']})}><option value="all">Priority: All</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select>}
      <div className={styles.sort}><Select aria-label="Sort" value={filters.sort} onChange={e=>set({sort:e.target.value as Filters['sort']})}><option value="updated">Updated</option><option value="title">Title</option>{tasks&&<><option value="due">Due date</option><option value="priority">Priority</option></>}</Select>
      <Button className={styles.direction} variant="secondary" aria-label="Sort direction" title={filters.direction==='asc'?'Ascending':'Descending'} onClick={()=>set({direction:filters.direction==='asc'?'desc':'asc'})}>{assetUrl('icons',sortIcon+'.svg')?<Icon name={sortIcon} size={15}/>:filters.direction==='asc'?'↑':'↓'}</Button></div>
    </div>
  </div>;
}
