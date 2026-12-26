import {useAppDispatch,useAppSelector} from '../../../app/store';
import {setTheme,type Theme} from '../../../app/globalSlice';
import styles from './ThemeSelector.module.scss';
export function ThemeSelector(){const theme=useAppSelector(s=>s.global.theme),dispatch=useAppDispatch();return <div className={styles.group} aria-label="Appearance">{(['light','dark','system'] as Theme[]).map(item=><button key={item} type="button" aria-pressed={theme===item} onClick={()=>dispatch(setTheme(item))}>{item[0].toUpperCase()+item.slice(1)}</button>)}</div>;}
