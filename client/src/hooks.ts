import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from './api';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');

/** Fetches `path`, and again whenever `reload` is called. */
export function useLoad<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setData(await api<T>('GET', path));
      setError('');
    } catch (e) {
      setError(messageOf(e));
    }
  }, [path]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, reload };
}

/** Runs a form action or button press, tracking whether it is in flight and why it failed. */
export function useAction(action: () => Promise<unknown>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (event?: FormEvent) => {
    event?.preventDefault();
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return { run, busy, error };
}
