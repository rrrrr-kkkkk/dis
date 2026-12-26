import type { SelectHTMLAttributes } from 'react';
import styles from './Select.module.scss';

export function Select({ children, className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) { return <select {...props} className={styles.select+' '+(className??'')}>{children}</select>; }
