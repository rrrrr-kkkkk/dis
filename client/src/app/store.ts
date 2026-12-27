import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { apiSlice } from './apiSlice';
import { globalReducer, persistConnection, persistTheme } from './globalSlice';

export function createAppStore(){
  const appStore=configureStore({reducer:{global:globalReducer,[apiSlice.reducerPath]:apiSlice.reducer},middleware:getDefault=>getDefault().concat(apiSlice.middleware),devTools:false});
  let previous=appStore.getState().global;
  appStore.subscribe(()=>{const current=appStore.getState().global;if(current.connection!==previous.connection||current.jwt!==previous.jwt)persistConnection(current.connection,current.jwt);if(current.theme!==previous.theme)persistTheme(current.theme);previous=current;});
  return appStore;
}
export const store=createAppStore();
export type RootState = ReturnType<typeof store.getState>;
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
