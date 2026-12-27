import {useEffect,type ReactNode} from 'react';
import {Navigate,Route,Routes} from 'react-router-dom';
import {useAppSelector} from './app/store';
import {ConnectPage} from './pages/ConnectPage/ConnectPage';
import {SettingsPage} from './pages/SettingsPage/SettingsPage';

function RequireSession({children}:{children:ReactNode}) {
  const {connection,jwt}=useAppSelector(s=>s.global);
  return connection && jwt ? children : <Navigate to="/connect" replace/>;
}

export function App() {
  const {connection,jwt,theme}=useAppSelector(s=>s.global);
  const authenticated=Boolean(connection && jwt);
  useEffect(()=>{
    const preference=window.matchMedia('(prefers-color-scheme: dark)');
    const apply=()=>{document.documentElement.dataset.theme=theme==='system'?(preference.matches?'dark':'light'):theme;};
    apply();
    preference.addEventListener('change',apply);
    return()=>preference.removeEventListener('change',apply);
  },[theme]);
  return <Routes>
    <Route path="/" element={<Navigate to={authenticated?'/settings':'/connect'} replace/>}/>
    <Route path="/connect" element={authenticated?<Navigate to="/settings" replace/>:<ConnectPage/>}/>
    <Route path="/settings" element={<RequireSession><SettingsPage/></RequireSession>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>;
}
