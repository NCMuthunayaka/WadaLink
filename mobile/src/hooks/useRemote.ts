import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';
export function useRemote<T>(url: string | null) {
    const [data, setData] = useState<T>();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const requestVersion = useRef(0);
    const reload = useCallback(async () => { const version = ++requestVersion.current; if (!url) { setLoading(false); return; } setLoading(true); setError(''); try {
        const response = await http.get<T>(url);
        if (version === requestVersion.current) setData(response.data);
    }
    catch (e) {
        if (version === requestVersion.current) setError(toApiError(e).message);
    }
    finally {
        if (version === requestVersion.current) setLoading(false);
    } }, [url]);
    useFocusEffect(useCallback(() => { void reload(); return () => { requestVersion.current += 1; }; }, [reload]));
    return { data, loading, error, reload };
}
