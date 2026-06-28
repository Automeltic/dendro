import React, { useReducer, createContext, useContext, type ReactNode } from 'react';
import type { AppState, AppAction, GraphData } from '../../src/types/index';

const initialState: AppState = {
  graph: null,
  selectedNodeId: null,
  searchQuery: '',
  filterCyclesOnly: false,
  isWatching: false,
  lastUpdated: null,
  error: null,
};

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_GRAPH':
      return { ...state, graph: action.payload, lastUpdated: new Date(), error: null };
    case 'SELECT_NODE':
      return { ...state, selectedNodeId: action.payload };
    case 'SET_SEARCH':
      return { ...state, searchQuery: action.payload };
    case 'TOGGLE_CYCLE_FILTER':
      return { ...state, filterCyclesOnly: !state.filterCyclesOnly };
    case 'SET_WATCHING':
      return { ...state, isWatching: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    default:
      return state;
  }
}

const AppContext = createContext<{
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}>({ state: initialState, dispatch: () => {} });

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  return <AppContext.Provider value={{ state, dispatch }}>{children}</AppContext.Provider>;
}

export function useAppState() {
  return useContext(AppContext);
}
