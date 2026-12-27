import {useEffect,useRef} from 'react';
import {Button} from '../../atoms/Button/Button';
import styles from './ConfirmDialog.module.scss';

export interface Confirmation {
  title:string;
  description:string;
  confirmLabel:string;
  danger?:boolean;
  onConfirm:()=>void;
}

export function ConfirmDialog({confirmation,onCancel}:{confirmation:Confirmation;onCancel:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current;
    const previous=document.activeElement;
    if(dialog&&!dialog.open)dialog.showModal();
    return()=>{if(dialog?.open)dialog.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};
  },[]);
  return <dialog ref={ref} className={styles.dialog} aria-labelledby="confirm-title" aria-describedby="confirm-description" onCancel={e=>{e.preventDefault();onCancel();}}>
    <h2 id="confirm-title">{confirmation.title}</h2>
    <p id="confirm-description">{confirmation.description}</p>
    <div className={styles.actions}>
      <Button variant="secondary" autoFocus onClick={onCancel}>Cancel</Button>
      <Button className={confirmation.danger?styles.danger:undefined} onClick={confirmation.onConfirm}>{confirmation.confirmLabel}</Button>
    </div>
  </dialog>;
}
