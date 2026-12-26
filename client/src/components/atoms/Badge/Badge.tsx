import type { ReactNode } from 'react';
import styles from './Badge.module.scss';

export function Badge({ children, tone='neutral', dot=false, title }: {children:ReactNode;tone?:'neutral'|'success'|'warning'|'error'|'info';dot?:boolean;title?:string}) {
  return <span className={styles.badge} data-tone={tone} title={title}>{dot&&<span className={styles.dot} aria-hidden="true"/>}{children}</span>;
}
