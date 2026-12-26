import type {ReactNode} from 'react';
import styles from './Banner.module.scss';
export function Banner({tone='error',children,action}:{tone?:'error'|'warning'|'info'|'success';children:ReactNode;action?:ReactNode}){return <div className={`${styles.banner} ${styles[tone]}`} role={tone==='error'?'alert':'status'}><div>{children}</div>{action}</div>;}
