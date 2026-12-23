export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

let onSessionLost = () => {};
export const setSessionLostHandler = (handler: () => void) => {
  onSessionLost = handler;
};

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Can’t reach TabSplit. Check that it is still running, then try again.');
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) onSessionLost();
    throw new ApiError(res.status, data.error ?? 'Something went wrong. Try again.');
  }
  return data;
}
