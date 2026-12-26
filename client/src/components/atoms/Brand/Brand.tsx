import {assetUrl} from '../../../utils/assetLoader';
import styles from './Brand.module.scss';
export function Brand({compactAtNarrow=false}:{compactAtNarrow?:boolean}){const logo=assetUrl('brand','logo-full.svg');const mark=assetUrl('brand','logo-mark.svg');return logo?<picture className={compactAtNarrow?styles.compact:undefined}>{compactAtNarrow&&mark&&<source media="(max-width:1023px)" srcSet={mark}/>}<img className={styles.logo} src={logo} alt="Lumi"/></picture>:<span className={styles.wordmark}>Lumi</span>;}
