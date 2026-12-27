import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {NoteHistory} from '../../src/components/organisms/NoteHistory/NoteHistory';
import {emptyRecord} from '../../src/modules/records/recordSchema';
import type {ItemRecord} from '../../src/types/records';
vi.mock('../../src/modules/records/recordApi',()=>({useNoteHistoryQuery:()=>({
 currentData:[
   {version:1,created_at:'2026-12-21T07:00:00Z',data:{...emptyRecord,title:'Note',content:'Original'}},
   {version:3,created_at:'2026-12-27T13:00:00Z',data:{...emptyRecord,title:'Note',content:'Latest'}},
   {version:2,created_at:'2026-12-26T07:00:00Z',data:{...emptyRecord,title:'Note',content:'Second'}}
 ],isLoading:false,isError:false,isFetching:false
})}));
afterEach(cleanup);
it('uses latest backend version as current even when the editor is stale',()=>{
 const record:ItemRecord={...emptyRecord,id:1,kind:'notes',title:'Note',version:2,state:'active',updated_at:'2026-12-26T07:00:00Z',deleted_at:null};
 const restore=vi.fn();
 render(<NoteHistory record={record} busy={false} onClose={vi.fn()} onRestore={restore}/>);
 expect(screen.getByRole('button',{name:/v3 Current/})).toBeTruthy();
 expect((screen.getByLabelText('Compare version') as HTMLSelectElement).value).toBe('3');
 fireEvent.click(screen.getByRole('button',{name:'Restore v2'}));
 expect(restore).toHaveBeenCalledWith(2,3);
});
