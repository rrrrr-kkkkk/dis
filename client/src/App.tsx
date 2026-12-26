import {useEffect,type ReactNode} from 'react';
import {Navigate,Route,Routes} from 'react-router-dom';
import {useAppSelector} from './app/store';
import {ConnectPage} from './pages/ConnectPage/ConnectPage';
import {LoginPage} from './pages/LoginPage/LoginPage';
import {RegisterPage} from './pages/RegisterPage/RegisterPage';
import {SettingsPage} from './pages/SettingsPage/SettingsPage';

function RequireConnection({children}:{children:ReactNode}){const connection=useAppSelector(s=>s.global.connection);return connection?children:<Navigate to="/connect" replace/>;}
function RequireAuth({children}:{children:ReactNode}){const {connection,jwt}=useAppSelector(s=>s.global);return !connection?<Navigate to="/connect" replace/>:!jwt?<Navigate to="/login" replace/>:children;}
export function App(){const {connection,jwt,theme}=useAppSelector(s=>s.global);useEffect(()=>{const preference=window.matchMedia('(prefers-color-scheme: dark)');const apply=()=>{document.documentElement.dataset.theme=theme==='system'?(preference.matches?'dark':'light'):theme;};apply();preference.addEventListener('change',apply);return()=>preference.removeEventListener('change',apply);},[theme]);return <Routes><Route path="/" element={<Navigate to={connection?(jwt?'/settings':'/login'):'/connect'} replace/>}/><Route path="/connect" element={<ConnectPage/>}/><Route path="/login" element={<RequireConnection><LoginPage/></RequireConnection>}/><Route path="/register" element={<RequireConnection><RegisterPage/></RequireConnection>}/><Route path="/settings" element={<RequireAuth><SettingsPage/></RequireAuth>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes>;}
