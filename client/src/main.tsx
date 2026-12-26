import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {Provider} from 'react-redux';
import {BrowserRouter} from 'react-router-dom';
import './styles/global.scss';
import {assetUrl} from './utils/assetLoader';
import {store} from './app/store';
import {App} from './App';

const favicon=assetUrl('brand','favicon.svg');
if(favicon){const link=document.createElement('link');link.rel='icon';link.href=favicon;document.head.append(link);}
createRoot(document.getElementById('root')!).render(<StrictMode><Provider store={store}><BrowserRouter><App/></BrowserRouter></Provider></StrictMode>);
