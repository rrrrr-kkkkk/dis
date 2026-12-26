import type {ButtonHTMLAttributes} from 'react';
import styles from './Button.module.scss';
export function Button({children,variant='primary',...props}:ButtonHTMLAttributes<HTMLButtonElement>&{variant?:'primary'|'secondary'|'quiet'}){return <button type="button" {...props} className={`${styles.button} ${styles[variant]} ${props.className??''}`}>{children}</button>;}
