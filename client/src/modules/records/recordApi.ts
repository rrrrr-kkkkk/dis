import { apiSlice } from '../../app/apiSlice';
import type { ItemRecord, NoteVersion, RecordAction, RecordFilters, RecordPage, RecordWrite } from '../../types/records';

export const recordApi = apiSlice.injectEndpoints({
  endpoints: build => ({
    records: build.query<RecordPage,RecordFilters>({
      query: ({kind,...filters})=>({path:`/api/${kind}`,params:Object.fromEntries(Object.entries(filters).map(([k,v])=>[k,String(v)]))}),
      providesTags: (_result,_error,{kind})=>[{type:'Records',id:kind}],
    }),
    writeRecord: build.mutation<ItemRecord,RecordWrite>({
      query: ({kind,id,...body})=>({path:`/api/${kind}${id===undefined?'':`/${id}`}`,method:id===undefined?'POST':'PATCH',body}),
      invalidatesTags: (result,_error,{kind,id})=>result?[{type:'Records',id:kind},{type:'History',id:id??result.id}]:[],
    }),
    recordAction: build.mutation<ItemRecord,RecordAction>({
      query: ({kind,id,...body})=>({path:`/api/${kind}/${id}/action`,method:'POST',body}),
      invalidatesTags: (result,_error,{kind,id})=>result?[{type:'Records',id:kind},{type:'History',id}]:[],
    }),
    noteHistory: build.query<NoteVersion[],number>({
      query:id=>({path:`/api/notes/${id}/history`}),providesTags:(_r,_e,id)=>[{type:'History',id}],
    }),
  }),
});
export const {useRecordsQuery,useWriteRecordMutation,useRecordActionMutation,useNoteHistoryQuery}=recordApi;
