const BASE = `${import.meta.env.VITE_API_URL || ''}/api`;

export class RequestError extends Error {
  constructor(message, { status = 0, code, field, email, retryAfterSeconds } = {}) {
    super(message);
    Object.assign(this, { status, code, field, email, retryAfterSeconds });
  }
}

export async function api(path, { method = 'GET', body, signal, keepalive } = {}) {
  const isForm = body instanceof FormData;
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      signal,
      keepalive,
      credentials: 'include',
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: isForm ? body : body && JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new RequestError('Could not reach PingPharma. Check your connection and try again.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.code === 'signed_out' && !path.endsWith('/me')) window.dispatchEvent(new CustomEvent('signed-out', { detail: path.startsWith('/admin') ? 'admin' : 'user' }));
    throw new RequestError(data.error || 'The server is not responding. Try again in a moment.', { status: res.status, ...data });
  }
  return data;
}

export const post = (path, body = {}) => api(path, { method: 'POST', body });
export const patch = (path, body) => api(path, { method: 'PATCH', body });
export const put = (path, body) => api(path, { method: 'PUT', body });
export const remove = (path, body) => api(path, { method: 'DELETE', body });
export const imageUrl = (id) => `${BASE}/images/${id}`;
