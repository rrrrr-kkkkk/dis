import {useEffect,type ReactNode} from 'react';
import {apiSlice,friendlyError,useStatusQuery} from '../../../app/apiSlice';
import {forgetConnection,signOut,verifySession} from '../../../app/globalSlice';
import {useAppDispatch,useAppSelector} from '../../../app/store';
import {connectionInfoSchema} from '../../../modules/connection/connectionSchema';
import {Brand} from '../../atoms/Brand/Brand';
import {Button} from '../../atoms/Button/Button';
import {Banner} from '../../molecules/Banner/Banner';
import styles from './SessionGate.module.scss';

export function SessionGate({children}:{children:ReactNode}) {
  const {connection,jwt,sessionVerified}=useAppSelector(state=>state.global);
  const dispatch=useAppDispatch();
  const pending=Boolean(connection&&jwt&&!sessionVerified);
  const status=useStatusQuery(undefined,{skip:!pending,refetchOnMountOrArgChange:true,pollingInterval:5000});

  useEffect(()=>{
    if(!pending||!jwt||status.isFetching||!status.isSuccess) return;
    const result=connectionInfoSchema.safeParse(status.data);
    if(result.success) dispatch(verifySession({jwt,info:result.data}));
  },[pending,jwt,status.isFetching,status.isSuccess,status.data,dispatch]);

  if(!pending) return children;

  const error=friendlyError(status.error);
  const invalidResponse=status.isSuccess&&!connectionInfoSchema.safeParse(status.data).success;
  const failed=Boolean(error||invalidResponse);
  const title=error?.code==='UNREACHABLE'?'Backend not reachable':error?.code==='TIMEOUT'?'Connection timed out':'Could not verify session';

  function forget(){
    dispatch(forgetConnection());
    dispatch(apiSlice.util.resetApiState());
  }

  return <main className={styles.page}>
    <section className={styles.card} aria-labelledby="session-heading" aria-busy={status.isFetching||!failed}>
      <Brand/>
      {failed ? <>
        <h1 id="session-heading">{title}</h1>
        <Banner tone={error?.code==='TIMEOUT'?'warning':'error'}>{error?.message??'The backend returned an unexpected session response.'}</Banner>
        <p>Retrying every 5 seconds. Your saved session has not been cleared.</p>
        <Button variant="secondary" disabled={status.isFetching} onClick={()=>void status.refetch()}>{status.isFetching?'Retrying.':'Retry now'}</Button>
        <Button variant="quiet" onClick={()=>{dispatch(signOut());dispatch(apiSlice.util.resetApiState());}}>Change backend address</Button>
        <Button variant="quiet" onClick={forget}>Forget this token</Button>
      </> : <>
        <h1 id="session-heading">Verifying session</h1>
        <div className={styles.loading} role="status"><span className={styles.spinner} aria-hidden="true"/><p>Checking your saved connection with the local backend.</p></div>
      </>}
    </section>
  </main>;
}
