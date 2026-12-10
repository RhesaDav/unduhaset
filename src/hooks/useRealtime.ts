import { createContext, useContext } from 'react';

export interface RealtimeContextValue {
  connected: boolean;
}

export const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function useRealtime(): RealtimeContextValue {
  const context = useContext(RealtimeContext);
  return context ?? { connected: false };
}
