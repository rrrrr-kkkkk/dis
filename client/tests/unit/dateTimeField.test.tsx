import {useState} from 'react';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach,expect,it,vi} from 'vitest';
import {DateTimeField} from '../../src/components/molecules/DateTimeField/DateTimeField';
import {RecordFilters} from '../../src/components/molecules/RecordFilters/RecordFilters';
import {dueDayLabel} from '../../src/modules/records/recordSchema';
import type {RecordFilters as Filters} from '../../src/types/records';

afterEach(cleanup);

it('selects date and time separately and clears the optional due date',async()=>{
 function Example(){
   const [value,setValue]=useState<string|null>(null);
   return <><DateTimeField id="due" value={value} onChange={setValue}/><output data-testid="due-value">{value??'none'}</output></>;
 }
 render(<Example/>);
 const date=screen.getByLabelText('Due date') as HTMLInputElement;
 const time=screen.getByLabelText('Due time (IST)') as HTMLInputElement;
 expect(time.disabled).toBe(true);
 fireEvent.change(date,{target:{value:'2026-12-28'}});
 expect(time.disabled).toBe(false);
 expect(screen.getByTestId('due-value').textContent).toBe('2026-12-28T');
 expect(screen.getByText('Select a time to set the due date.')).toBeTruthy();
 fireEvent.change(time,{target:{value:'17:30'}});
 expect(screen.getByTestId('due-value').textContent).toBe('2026-12-28T17:30');
 expect(screen.getByText(/28 Dec 2026.*IST/)).toBeTruthy();
 await userEvent.setup().click(screen.getByRole('button',{name:'Clear due date'}));
 expect(date.value).toBe('');
 expect(time.disabled).toBe(true);
 expect(screen.getByTestId('due-value').textContent).toBe('none');
});
it('preserves the existing time when selecting another day',()=>{
 const change=vi.fn();
 render(<DateTimeField id="due" value="2026-12-27T17:30:00" onChange={change}/>);
 fireEvent.change(screen.getByLabelText('Due date'),{target:{value:'2026-12-28'}});
 expect(change).toHaveBeenCalledWith('2026-12-28T17:30:00');
});
it('uses IST for Today and Tomorrow labels',()=>{
 const now=new Date('2026-12-27T19:30:00Z');
 expect(dueDayLabel('2026-12-28T09:00',now)).toBe('Today');
 expect(dueDayLabel('2026-12-29T09:00',now)).toBe('Tomorrow');
 expect(dueDayLabel(null,now)).toBe('—');
});
it('task filter chips switch views without retaining incompatible status',async()=>{
 const set=vi.fn();
 const filters:Filters={kind:'tasks',q:'',state:'active',status:'open',project:'',priority:'all',pinned:false,sort:'due',direction:'asc',page:1,limit:250};
 render(<RecordFilters filters={filters} search="" onSearch={()=>{}} set={set} projects={[]}/>);
 const user=userEvent.setup();
 expect(screen.getByRole('button',{name:'Open'}).getAttribute('aria-pressed')).toBe('true');
 await user.click(screen.getByRole('button',{name:'Due today'}));
 expect(set).toHaveBeenCalledWith({state:'active',status:'today',pinned:false});
 await user.click(screen.getByRole('button',{name:'Trash'}));
 expect(set).toHaveBeenCalledWith({state:'trash',status:'all',pinned:false});
});
