import {Button} from '../../atoms/Button/Button';
import styles from './Pagination.module.scss';
export function Pagination({page,limit,total,onPage}:{page:number;limit:number;total:number;onPage:(value:number)=>void}){
 const pages=Math.max(1,Math.ceil(total/limit));
 const numbers=Array.from(new Set([1,page-1,page,page+1,pages].filter(n=>n>=1&&n<=pages))).sort((a,b)=>a-b);
 return <div className={styles.pagination}><span>{total?((page-1)*limit+1)+'-'+Math.min(page*limit,total):0} of {total}</span>
   <nav aria-label="Record pagination"><Button variant="quiet" aria-label="Previous page" disabled={page<=1} onClick={()=>onPage(page-1)}>&#8249;</Button>
   {numbers.map((n,i)=><span className={styles.pageGroup} key={n}>{i>0&&n-numbers[i-1]>1&&<span aria-hidden="true">...</span>}<Button variant="quiet" aria-label={`Page ${n}`} aria-current={page===n?'page':undefined} onClick={()=>onPage(n)} disabled={page===n}>{n}</Button></span>)}
   <Button variant="quiet" aria-label="Next page" disabled={page>=pages} onClick={()=>onPage(page+1)}>&#8250;</Button></nav>
 </div>;
}
