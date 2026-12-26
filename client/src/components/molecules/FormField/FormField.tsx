import type {ReactNode} from 'react';
import styles from './FormField.module.scss';
export function FormField({id,label,error,hint,children}:{id:string;label:string;error?:string;hint?:string;children:ReactNode}){return <div className={styles.field}><label htmlFor={id}>{label}</label>{children}{error?<span id={`${id}-error`} className={styles.error} role="alert">{error}</span>:hint?<span id={`${id}-hint`} className={styles.hint}>{hint}</span>:null}</div>;}
