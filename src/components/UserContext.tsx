import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { UserContext } from './userContextValue';

const STORAGE_KEY = 'harness.userId';

export function UserProvider({ children }: { children: ReactNode }) {
    const [userId, setUserId] = useState<number | null>(() => {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? Number(raw) : NaN;
        return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    });

    useEffect(() => {
        if (userId == null) {
            localStorage.removeItem(STORAGE_KEY);
        } else {
            localStorage.setItem(STORAGE_KEY, String(userId));
        }
    }, [userId]);

    const value = useMemo(() => ({ userId, setUserId }), [userId]);

    return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}
