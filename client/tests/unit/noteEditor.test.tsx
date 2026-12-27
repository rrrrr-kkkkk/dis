import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {NoteEditor} from '../../src/components/organisms/NoteEditor/NoteEditor';
import {useRecordEditor} from '../../src/modules/records/useRecordEditor';
import {emptyRecord} from '../../src/modules/records/recordSchema';
import type {ItemRecord} from '../../src/types/records';
const {write}=vi.hoisted(()=>({write:vi.fn()}));
vi.mock('../../src/modules/records/recordApi',()=>({useWriteRecordMutation:()=>[write]}));
const record:ItemRecord={...emptyRecord,id:1,kind:'notes',title:'Migration plan',content:'# Window\nSaturday night\n# Steps\n1. Final sync\n2. Switch',project:'Alpha',tag:'migration',state:'active',version:1,updated_at:'2026-12-27T12:00:00Z',deleted_at:null};
function Harness(){
 const editor=useRecordEditor('notes','local');
 return editor.draft.open?<NoteEditor editor={editor} projects={['Alpha']} onHistory={()=>{}} onState={()=>{}} onClose={()=>{}} actionBusy={false}/>:<button onClick={()=>editor.open(record)}>Open</button>;
}
beforeEach(()=>{sessionStorage.clear();write.mockReset();});
afterEach(()=>{cleanup();vi.useRealTimers();});
it('renders an inline document with real metadata and edits without an edit-page button',async()=>{
 vi.useFakeTimers();
 write.mockImplementation((payload)=>({unwrap:()=>Promise.resolve({...record,...payload.data,version:2})}));
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Open'}));
 expect(screen.getByRole('heading',{name:'Window'})).toBeTruthy();
 expect(screen.getAllByRole('listitem')).toHaveLength(2);
 expect((screen.getByRole('combobox',{name:'Project'}) as HTMLInputElement).value).toBe('Alpha');
 expect((screen.getByRole('textbox',{name:'Tag'}) as HTMLInputElement).value).toBe('migration');
 fireEvent.change(screen.getByRole('textbox',{name:'Tag'}),{target:{value:'release'}});
 fireEvent.click(screen.getByRole('button',{name:'Edit note text'}));
 fireEvent.change(screen.getByRole('textbox',{name:'Note text'}),{target:{value:'# Window\nEdited text'}});
 await act(async()=>{await vi.advanceTimersByTimeAsync(60000);});
 expect(write).not.toHaveBeenCalled();
 expect(screen.getByRole('status').textContent).toBe('Unsaved changes');
 await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Save'}));});
 expect(write.mock.calls[0][0].data.tag).toBe('release');
 expect(write.mock.calls[0][0].data.content).toBe('# Window\nEdited text');
 expect(screen.getByRole('button',{name:'Edit note text'}).textContent).toContain('Edited text');
 expect((screen.getByRole('button',{name:'Save'}) as HTMLButtonElement).disabled).toBe(true);
});

it('keeps the editor layout stable when the Save button receives focus and saves once',async()=>{
 vi.useFakeTimers();
 write.mockImplementation(payload=>({unwrap:()=>Promise.resolve({...record,...payload.data,version:2})}));
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Open'}));
 fireEvent.click(screen.getByRole('button',{name:'Edit note text'}));
 const text=screen.getByRole('textbox',{name:'Note text'});
 fireEvent.change(text,{target:{value:'Manual edit'}});
 const save=screen.getByRole('button',{name:'Save'});
 fireEvent.blur(text,{relatedTarget:save});
 expect(screen.getByRole('textbox',{name:'Note text'})).toBeTruthy();
 await act(async()=>{fireEvent.click(save);await vi.advanceTimersByTimeAsync(900);});
 expect(write).toHaveBeenCalledTimes(1);
 expect(write.mock.calls[0][0].data.content).toBe('Manual edit');
 expect(screen.getByRole('button',{name:'Edit note text'}).textContent).toContain('Manual edit');
});
it('explains an outdated backend instead of losing the note draft',async()=>{
 vi.useFakeTimers();
 write.mockImplementation(()=>({unwrap:()=>Promise.reject({status:422,code:'VALIDATION_ERROR',message:'Check the highlighted fields.',fields:[{field:'data.tag',message:'Extra inputs are not permitted'}]})}));
 render(<Harness/>);fireEvent.click(screen.getByRole('button',{name:'Open'}));
 fireEvent.change(screen.getByRole('textbox',{name:'Tag'}),{target:{value:'release'}});
 await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Save'}));await vi.advanceTimersByTimeAsync(1000);});
 expect(screen.getByRole('status').textContent).toContain('Restart the backend');
 expect((screen.getByRole('textbox',{name:'Tag'}) as HTMLInputElement).value).toBe('release');
 expect(write).toHaveBeenCalledTimes(1);
});
