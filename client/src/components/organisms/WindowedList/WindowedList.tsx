import {useState,type KeyboardEvent,type ReactNode} from 'react';
import styles from './WindowedList.module.scss';
export function WindowedList<T>({items,rowHeight=58,render,getKey}:{items:T[];rowHeight?:number;render:(item:T,index:number)=>ReactNode;getKey?:(item:T)=>string|number}) {
  const [scroll,setScroll]=useState(0);
  const height=420, buffer=10;
  const start=Math.min(Math.max(0,Math.floor(scroll/rowHeight)-buffer),Math.max(0,items.length-Math.ceil(height/rowHeight)));
  const end=Math.min(items.length,start+Math.ceil(height/rowHeight)+2*buffer);
  function scrollByKey(event:KeyboardEvent<HTMLDivElement>) {
    if(event.target!==event.currentTarget)return;
    const viewport=event.currentTarget;
    const max=Math.max(0,items.length*rowHeight-height);
    const next=event.key==='Home'?0:event.key==='End'?max:event.key==='PageDown'?scroll+height:event.key==='PageUp'?scroll-height:event.key==='ArrowDown'?scroll+rowHeight:event.key==='ArrowUp'?scroll-rowHeight:null;
    if(next===null)return;
    event.preventDefault();
    const value=Math.min(max,Math.max(0,next));viewport.scrollTop=value;setScroll(value);
  }
  return <div className={styles.viewport} role="region" tabIndex={0} aria-label="Scrollable records" style={{maxHeight:height}} onScroll={e=>setScroll(e.currentTarget.scrollTop)} onKeyDown={scrollByKey}>
    <div style={{height:items.length*rowHeight,position:'relative'}}>
      <div style={{position:'absolute',top:start*rowHeight,left:0,right:0}}>
        {items.slice(start,end).map((item,i)=><div key={getKey?getKey(item):start+i} style={{height:rowHeight}}>{render(item,start+i)}</div>)}
      </div>
    </div>
  </div>;
}
