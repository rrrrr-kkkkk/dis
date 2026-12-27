export type RecordKind = 'tasks'|'notes';
export type RecordState = 'active'|'trash'|'archived';
export interface RecordInput {
  title:string; content:string; project:string; due:string|null;
  priority:'low'|'medium'|'high'; status:'open'|'done'; pinned:boolean; tag:string;
}
export interface ItemRecord extends RecordInput {
  id:number; kind:RecordKind; version:number; state:RecordState; updated_at:string; deleted_at:string|null;
}
export interface RecordCounts {active:number; pinned:number; archived:number; trash:number}
export interface RecordPage {
  items:ItemRecord[]; total:number; page:number; limit:number; open_count:number; view_count:number; projects:string[]; counts?:RecordCounts;
}
export interface RecordFilters {
  kind:RecordKind; q:string; state:RecordState; status:'all'|'open'|'done'|'today'; project:string;
  priority:'all'|'low'|'medium'|'high'; pinned:boolean; sort:'due'|'title'|'updated'|'priority';
  direction:'asc'|'desc'; page:number; limit:number;
}
export interface RecordWrite {kind:RecordKind; id?:number; request_key:string; version?:number; data:RecordInput}
export interface RecordAction {kind:RecordKind; id:number; request_key:string; version:number; state?:RecordState; restore_version?:number}
export interface NoteVersion {version:number; created_at:string; data:RecordInput}
