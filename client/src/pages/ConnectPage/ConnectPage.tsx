import {useRef,useState} from 'react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {useNavigate} from 'react-router-dom';
import {useConnectMutation,friendlyError,apiSlice} from '../../app/apiSlice';
import {useAppDispatch,useAppSelector} from '../../app/store';
import {forgetConnection,setConnection} from '../../app/globalSlice';
import {connectionSchema} from '../../modules/connection/connectionSchema';
import {normalizeBackendAddress} from '../../utils/localAddress';
import {Brand} from '../../components/atoms/Brand/Brand';
import {Button} from '../../components/atoms/Button/Button';
import {Input} from '../../components/atoms/Input/Input';
import {FormField} from '../../components/molecules/FormField/FormField';
import {Banner} from '../../components/molecules/Banner/Banner';
import type {ApiError,ConnectionCredentials} from '../../types/api';
import styles from './ConnectPage.module.scss';
export function ConnectPage(){const connection=useAppSelector(s=>s.global.connection),dispatch=useAppDispatch(),navigate=useNavigate();const [connect,{isLoading}]=useConnectMutation();const active=useRef<ReturnType<typeof connect>|null>(null);const [visible,setVisible]=useState(false),[error,setError]=useState<ApiError|null>(null);
  const {register,handleSubmit,reset,formState:{errors}}=useForm<ConnectionCredentials>({resolver:zodResolver(connectionSchema),defaultValues:{address:connection?.address??'127.0.0.1:8000',token:connection?.token??''}});
  async function submit(data:ConnectionCredentials){setError(null);const credentials={address:normalizeBackendAddress(data.address),token:data.token};const pending=connect(credentials);active.current=pending;try{const info=await pending.unwrap();if(info.status!=='connected')throw {code:'INVALID_RESPONSE',message:'This is not a Lumi backend.'};dispatch(apiSlice.util.resetApiState());dispatch(setConnection({credentials,info}));navigate('/login',{replace:true});}catch(cause){setError(friendlyError(cause));}finally{active.current=null;}}
  function forget(){active.current?.abort();dispatch(forgetConnection());dispatch(apiSlice.util.resetApiState());reset({address:'127.0.0.1:8000',token:''});setError(null);}
  return <main className={styles.page}><form className={styles.card} noValidate onSubmit={handleSubmit(submit)}><Brand/><h1>Connect to Lumi</h1><p>Lumi runs on this computer. Enter where your backend is running and your local access token.</p>{error&&<Banner tone={error.code==='TOKEN_REJECTED'||error.code==='TIMEOUT'?'warning':'error'}><strong>{error.code==='TOKEN_REJECTED'?'Token rejected':error.code==='UNREACHABLE'?'Backend not reachable':error.code==='TIMEOUT'?'Connection timed out':'Could not connect'}</strong><p>{error.message}</p></Banner>}
    <FormField id="address" label="Backend address *" error={errors.address?.message}><Input id="address" disabled={isLoading} aria-invalid={!!errors.address} {...register('address')}/></FormField>
    <FormField id="token" label="Access token *" error={errors.token?.message} hint="Kept for this browser session only. Never in the address bar or logs."><div className={styles.token}><Input id="token" autoComplete="off" type={visible?'text':'password'} disabled={isLoading} aria-invalid={!!errors.token} {...register('token')}/><Button variant="secondary" onClick={()=>setVisible(v=>!v)}>{visible?'Hide':'Show'}</Button></div></FormField>
    <Button type="submit" disabled={isLoading}>{isLoading?'Connecting…':'Connect'}</Button>{isLoading&&<Button variant="secondary" onClick={()=>active.current?.abort()}>Cancel</Button>}{connection&&<Button variant="quiet" onClick={forget}>Forget this token</Button>}
    {error?.code==='UNREACHABLE'&&<ol><li>Start the backend from its folder.</li><li>Check the port in its settings.</li><li>Allow this client in its CORS list.</li></ol>}</form></main>;
}
