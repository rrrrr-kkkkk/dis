import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { apiSlice } from './apiSlice';
import { globalReducer, persistConnection, persistTheme } from './globalSlice';

export const store = configureStore({reducer:{global:globalReducer,[apiSlice.reducerPath]:apiSlice.reducer},middleware:getDefault=>getDefault().concat(apiSlice.middleware),devTools:false});
let previous = store.getState().global;
store.subscribe(()=>{const current=store.getState().global;if(current.connection!==previous.connection)persistConnection(current.connection);if(current.theme!==previous.theme)persistTheme(current.theme);previous=current;});
export type RootState = ReturnType<typeof store.getState>;
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
