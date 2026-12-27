import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {ConfirmDialog} from '../../src/components/molecules/ConfirmDialog/ConfirmDialog';
import {Pagination} from '../../src/components/molecules/Pagination/Pagination';
import {RecordFilters} from '../../src/components/molecules/RecordFilters/RecordFilters';
import type {RecordFilters as Filters} from '../../src/types/records';

afterEach(()=>cleanup());
describe('record controls',()=>{
 it('uses an in-app confirmation with explicit cancel and confirm actions',()=>{
   const originalShow=HTMLDialogElement.prototype.showModal;
   const originalClose=HTMLDialogElement.prototype.close;
   HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
   HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
   try{
     const confirm=vi.fn(),cancel=vi.fn();
     render(<ConfirmDialog confirmation={{title:'Move to Trash?',description:'Restore for 30 days.',confirmLabel:'Move to Trash',onConfirm:confirm}} onCancel={cancel}/>);
     expect(screen.getByRole('dialog',{name:'Move to Trash?'})).toBeTruthy();
     fireEvent.click(screen.getByRole('button',{name:'Cancel'}));
     expect(cancel).toHaveBeenCalledOnce();expect(confirm).not.toHaveBeenCalled();
     fireEvent.click(screen.getByRole('button',{name:'Move to Trash'}));
     expect(confirm).toHaveBeenCalledOnce();
     cleanup();
   }finally{HTMLDialogElement.prototype.showModal=originalShow;HTMLDialogElement.prototype.close=originalClose;}
 });
 it('selects a numbered server page',()=>{
   const select=vi.fn();
   render(<Pagination page={2} limit={250} total={1300} onPage={select}/>);
   expect(screen.getByRole('button',{name:'Page 2'}).getAttribute('aria-current')).toBe('page');
   fireEvent.click(screen.getByRole('button',{name:'Page 3'}));
   expect(select).toHaveBeenCalledWith(3);
 });
 it('shows server counts and selects the pinned filter',()=>{
   const set=vi.fn();
   const filters:Filters={kind:'notes',q:'',state:'active',status:'all',project:'',priority:'all',pinned:false,sort:'updated',direction:'desc',page:1,limit:250};
   render(<RecordFilters filters={filters} search="" onSearch={vi.fn()} set={set} projects={[]} counts={{active:86,pinned:4,archived:2,trash:5}}/>);
   expect(screen.getByRole('button',{name:'All 86'})).toBeTruthy();
   expect(screen.getByRole('button',{name:'Trash 5'})).toBeTruthy();
   fireEvent.click(screen.getByRole('button',{name:'Pinned 4'}));
   expect(set).toHaveBeenCalledWith({state:'active',status:'all',pinned:true});
 });
});
