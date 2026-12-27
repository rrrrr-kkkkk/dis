import {useState,type ReactNode} from 'react';
import styles from './WindowedList.module.scss';
export function WindowedList<T>({items,rowHeight=58,render}:{items:T[];rowHeight?:number;render:(item:T,index:number)=>ReactNode}) {
  const [scroll,setScroll]=useState(0);
  const height=420, buffer=10;
  const start=Math.min(Math.max(0,Math.floor(scroll/rowHeight)-buffer),Math.max(0,items.length-Math.ceil(height/rowHeight)));
  const end=Math.min(items.length,start+Math.ceil(height/rowHeight)+2*buffer);
  return <div className={styles.viewport} tabIndex={0} aria-label="Scrollable records" style={{maxHeight:height}} onScroll={e=>setScroll(e.currentTarget.scrollTop)}>
    <div style={{height:items.length*rowHeight,position:'relative'}}>
      <div style={{position:'absolute',top:start*rowHeight,left:0,right:0}}>
        {items.slice(start,end).map((item,i)=><div key={start+i} style={{height:rowHeight}}>{render(item,start+i)}</div>)}
      </div>
    </div>
  </div>;
}
