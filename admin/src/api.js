const TOKEN_KEY = 'evt_admin_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers,
      body: options.body && !(options.body instanceof FormData)
        ? JSON.stringify(options.body)
        : options.body,
    });
  } catch (_) {
    throw new Error('无法连接后端，请确认 server 服务已启动');
  }

  let payload;
  try {
    payload = await response.json();
  } catch (_) {
    throw new Error(`接口返回异常（${response.status}）`);
  }

  if (!response.ok || payload.ok !== true) {
    if (response.status === 401 && path !== '/api/admin/login') {
      clearToken();
      if (window.location.hash !== '#/login') {
        window.location.hash = '#/login';
      }
    }
    throw new Error((payload.error && payload.error.message) || `请求失败（${response.status}）`);
  }
  return payload.data;
}

export async function login(username, password) {
  const data = await api('/api/admin/login', {
    method: 'POST',
    body: { username, password },
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  return data;
}

export async function logout() {
  try {
    if (getToken()) {
      await api('/api/admin/logout', { method: 'POST' });
    }
  } finally {
    clearToken();
  }
}
