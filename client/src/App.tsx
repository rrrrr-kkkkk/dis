import {useEffect,type ReactNode} from 'react';
import {Navigate,Route,Routes} from 'react-router-dom';
import {useAppSelector} from './app/store';
import {ConnectPage} from './pages/ConnectPage/ConnectPage';
import {TasksPage} from './pages/TasksPage/TasksPage';
import {NotesPage} from './pages/NotesPage/NotesPage';
import {SettingsPage} from './pages/SettingsPage/SettingsPage';
import {SessionGate} from './components/organisms/SessionGate/SessionGate';

function RequireSession({children}:{children:ReactNode}) {
  const {connection,jwt,sessionVerified}=useAppSelector(s=>s.global);
  return connection && jwt && sessionVerified ? children : <Navigate to="/connect" replace/>;
}

export function App() {
  const {connection,jwt,sessionVerified,theme}=useAppSelector(s=>s.global);
  const authenticated=Boolean(connection && jwt && sessionVerified);
  useEffect(()=>{
    const preference=window.matchMedia('(prefers-color-scheme: dark)');
    const apply=()=>{document.documentElement.dataset.theme=theme==='system'?(preference.matches?'dark':'light'):theme;};
    apply();
    preference.addEventListener('change',apply);
    return()=>preference.removeEventListener('change',apply);
  },[theme]);
  return <SessionGate><Routes>
    <Route path="/" element={<Navigate to={authenticated?'/settings':'/connect'} replace/>}/>
    <Route path="/connect" element={authenticated?<Navigate to="/settings" replace/>:<ConnectPage/>}/>
    <Route path="/tasks" element={<RequireSession><TasksPage/></RequireSession>}/>
    <Route path="/notes" element={<RequireSession><NotesPage/></RequireSession>}/>
    <Route path="/settings" element={<RequireSession><SettingsPage/></RequireSession>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes></SessionGate>;
}
