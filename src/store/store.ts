import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import visits from '../features/visits/visitsSlice';

export const createAppStore = () => configureStore({ reducer: { visits } });
export const store = createAppStore();

export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector = useSelector.withTypes<ReturnType<typeof store.getState>>();
