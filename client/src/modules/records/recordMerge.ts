import type {RecordInput} from '../../types/records';

// Only apply changes automatically when the other side has not changed that value.
// Overlapping edits retain the draft and are flagged for explicit review.
export function suggestMerge(base:RecordInput|null,mine:RecordInput,theirs:RecordInput){
 const data={...mine};
 let unresolved=0;
 function mergeField<K extends keyof RecordInput>(key:K){
   if(mine[key]===theirs[key])return;
   if(base&&mine[key]===base[key])data[key]=theirs[key];
   else if(!base||theirs[key]!==base[key])unresolved++;
 }
 (['title','project','due','priority','status','pinned','tag'] as const).forEach(mergeField);
 if(mine.content!==theirs.content){
   if(base&&mine.content===base.content)data.content=theirs.content;
   else if(!base||theirs.content!==base.content){
     const original=base?.content.split('\n'),local=mine.content.split('\n'),remote=theirs.content.split('\n');
     if(original&&original.length===local.length&&original.length===remote.length){
       data.content=local.map((line,i)=>{
         if(line===remote[i]||remote[i]===original[i])return line;
         if(line===original[i])return remote[i];
         unresolved++;return line;
       }).join('\n');
     }else unresolved++;
   }
 }
 return {data,unresolved};
}
