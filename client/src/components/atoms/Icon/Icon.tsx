import {assetUrl} from '../../../utils/assetLoader';
import styles from './Icon.module.scss';
export function Icon({name,size=18}:{name:string;size?:number}){const url=assetUrl('icons',`${name}.svg`);return url?<span aria-hidden="true" className={styles.icon} style={{width:size,height:size,maskImage:`url(${url})`,WebkitMaskImage:`url(${url})`}}/>:null;}
