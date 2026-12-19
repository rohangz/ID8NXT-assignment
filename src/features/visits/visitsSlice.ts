import { createSlice } from '@reduxjs/toolkit';
import type { Visit } from './visit';
import { loadVisits, saveVisit } from './visitsThunks';

type VisitsState = {
  items: Visit[];
  loadState: 'idle' | 'loading' | 'ready' | 'error';
  requestId?: string;
  saving: boolean;
  saveFailed: boolean;
};

const initialState: VisitsState = {
  items: [], loadState: 'idle', saving: false, saveFailed: false,
};

const visitsSlice = createSlice({
  name: 'visits',
  initialState,
  reducers: {
    clearSaveError(state) {
      state.saveFailed = false;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(loadVisits.pending, (state, action) => {
        state.requestId = action.meta.requestId;
        state.loadState = 'loading';
      })
      .addCase(loadVisits.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.items = action.payload;
        state.loadState = 'ready';
      })
      .addCase(loadVisits.rejected, (state, action) => {
        if (state.requestId === action.meta.requestId) state.loadState = 'error';
      })
      .addCase(saveVisit.pending, state => {
        state.saving = true;
        state.saveFailed = false;
      })
      .addCase(saveVisit.fulfilled, (state, action) => {
        state.saving = false;
        // Ignore any read started before this write. Today reloads on return.
        state.requestId = undefined;
        state.items.unshift(action.payload);
        state.loadState = 'ready';
      })
      .addCase(saveVisit.rejected, state => {
        state.saving = false;
        state.saveFailed = true;
      });
  },
});

export const { clearSaveError } = visitsSlice.actions;
export default visitsSlice.reducer;
