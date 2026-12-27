import {test,expect} from '@playwright/test';
import type {ItemRecord,NoteVersion,RecordInput} from '../../src/types/records';

test('tasks, manual note save, conflict, history and trash at laptop size',async({page},testInfo)=>{
 const clientOrigin=`http://127.0.0.1:${process.env.LUMI_TEST_PORT??5173}`;
 const info={status:'connected',llm_key_configured:true,llm_configured:true,request_timeout_seconds:30,today_cost_usd:'0.00'};
 const base:RecordInput={title:'Release checklist',content:'Original notes',project:'Alpha',due:null,priority:'medium',status:'open',pinned:false,tag:''};
 const timestamp='2026-12-27T10:30:00Z';
 let task:ItemRecord={...base,id:1,kind:'tasks',version:1,state:'active',updated_at:timestamp,deleted_at:null};
 let note:ItemRecord={...base,title:'Train notes',id:2,kind:'notes',version:1,state:'active',updated_at:timestamp,deleted_at:null};
 const versions:NoteVersion[]=[{version:1,created_at:timestamp,data:{...base,title:'Train notes'}}];
 let conflictNext=false;
 const requests:string[]=[];
 const outside:string[]=[];
 function snapshot(){const {title,content,project,due,priority,status,pinned,tag}=note;versions.unshift({version:note.version,created_at:timestamp,data:{title,content,project,due,priority,status,pinned,tag}});}
 await page.setViewportSize({width:1280,height:720});
 await page.addInitScript(()=>sessionStorage.setItem('lumi.connection',JSON.stringify({address:'http://127.0.0.1:8000',token:'test-token',jwt:'test-jwt'})));
 await page.route('**/*',async(route)=>{
   const url=new URL(route.request().url()),method=route.request().method();
   if(url.origin===clientOrigin)return route.continue();
   if(url.origin!=='http://127.0.0.1:8000'){outside.push(url.origin);return route.abort();}
   const headers={'access-control-allow-origin':clientOrigin,'access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS','access-control-allow-headers':'X-API-Token,Authorization,Content-Type'};
   if(method==='OPTIONS')return route.fulfill({headers,status:204});
   if(url.pathname==='/api/auth/session')return route.fulfill({headers,json:info});
   if(method==='GET'&&(url.pathname==='/api/tasks'||url.pathname==='/api/notes')){
     const current=url.pathname.endsWith('tasks')?task:note;
     const query=url.searchParams.get('q')??'';
     const filtered=current.state===(url.searchParams.get('state')??'active')&&(current.title.toLowerCase().includes(query.toLowerCase())||current.content.toLowerCase().includes(query.toLowerCase()));
     return route.fulfill({headers,json:{items:filtered?[current]:[],total:Number(filtered),page:1,limit:250,open_count:current.status==='open'?1:0,view_count:Number(filtered),projects:['Alpha']}});
   }
   if(url.pathname==='/api/tasks/1'&&method==='PATCH'){
     const body=route.request().postDataJSON();requests.push(body.request_key);task={...task,...body.data,version:task.version+1};return route.fulfill({headers,json:task});
   }
   if(url.pathname==='/api/notes/2'&&method==='PATCH'){
     const body=route.request().postDataJSON();requests.push(body.request_key);
     if(conflictNext){conflictNext=false;note={...note,content:'Elsewhere edit',version:note.version+1};snapshot();return route.fulfill({headers,status:409,json:{code:'RECORD_CONFLICT',message:'Changed elsewhere',details:{current:note}}});}
     note={...note,...body.data,version:note.version+1};snapshot();return route.fulfill({headers,json:note});
   }
   if(url.pathname==='/api/notes/2/history')return route.fulfill({headers,json:versions});
   if(url.pathname==='/api/notes/2/action'){
     const body=route.request().postDataJSON();
     if(body.restore_version){note={...note,...versions.find(v=>v.version===body.restore_version)!.data,version:note.version+1};}
     else note={...note,state:body.state,version:note.version+1,deleted_at:body.state==='trash'?timestamp:null};
     snapshot();return route.fulfill({headers,json:note});
   }
   return route.fulfill({headers,status:404,json:{code:'NOT_FOUND',message:'Not found'}});
 });
 await page.goto('/tasks');
 await expect(page.getByRole('button',{name:'Release checklist'})).toBeVisible();
 await page.getByRole('button',{name:'Mark done'}).click();
 await expect(page.getByRole('button',{name:'Mark open'})).toBeVisible();
 await page.getByRole('button',{name:'Release checklist'}).click();
 await expect(page.getByLabel('Title *')).toHaveValue('Release checklist');
 await page.screenshot({path:testInfo.outputPath('tasks-laptop.png'),fullPage:true});
 await page.getByRole('navigation').getByRole('link',{name:'Notes',exact:true}).click();
 await page.getByRole('button',{name:/Train notes/}).click();
 await page.getByRole('button',{name:'Edit note text'}).click();
 await page.getByLabel('Note text').fill('First saved edit');
 await page.getByRole('region',{name:'Note editor'}).getByRole('button',{name:'Save',exact:true}).click();
 await expect(page.getByText('Saved just now')).toBeVisible();
 conflictNext=true;
 await page.getByRole('button',{name:'Edit note text'}).click();
 await page.getByLabel('Note text').fill('My second edit');
 await page.getByRole('region',{name:'Note editor'}).getByRole('button',{name:'Save',exact:true}).click();
 await expect(page.getByRole('dialog',{name:/changed somewhere else/})).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('conflict-laptop.png'),fullPage:true});
 await page.getByRole('button',{name:'Keep mine'}).click();
 await expect(page.getByText('Saved just now')).toBeVisible();
 await expect(page.getByRole('button',{name:'Edit note text'})).toContainText('My second edit');
 await page.screenshot({path:testInfo.outputPath('notes-laptop.png'),fullPage:true});
 await page.getByRole('button',{name:/History/}).click();
 await expect(page.getByRole('heading',{name:'Note history'})).toBeVisible();
 await page.getByLabel('Older version').selectOption('1');
 await page.screenshot({path:testInfo.outputPath('history-laptop.png'),fullPage:true});
 await page.getByRole('button',{name:'Restore v1'}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Restore version'}).click();
 await expect(page.getByRole('button',{name:'Edit note text'})).toContainText('Original notes');
 await page.getByRole('button',{name:'Trash',exact:true}).last().click();
 await page.getByRole('dialog').getByRole('button',{name:'Move to Trash'}).click();
 await expect(page.getByText('This note is in Trash.')).toBeVisible();
 await page.getByRole('button',{name:'Trash',exact:true}).click();
 await page.getByRole('button',{name:'Restore',exact:true}).last().click();
 await expect(page.getByRole('button',{name:'Edit note text'})).toContainText('Original notes');
 await page.setViewportSize({width:390,height:844});
 await expect(page.getByRole('heading',{name:'Notes',exact:true,level:1})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 expect(new Set(requests).size).toBe(requests.length);
 expect(outside).toEqual([]);
});
