import { createContext } from 'react';

export interface UserContextValue {
  userId: number | null;
  setUserId: (id: number | null) => void;
}

export const UserContext = createContext<UserContextValue | null>(null);
