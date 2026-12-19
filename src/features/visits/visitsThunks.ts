import { createAsyncThunk } from '@reduxjs/toolkit';
import { insertVisit, listVisitsForDay } from '../../database/visitRepository';
import type { Visit, VisitDraft } from './visit';

export const loadVisits = createAsyncThunk('visits/load', (timestamp: number) =>
  listVisitsForDay(timestamp),
);

export const saveVisit = createAsyncThunk<Visit, VisitDraft, { state: { visits: { saving: boolean } } }>(
  'visits/save',
  draft => insertVisit(draft),
  { condition: (_, { getState }) => !getState().visits.saving },
);
