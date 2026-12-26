export const API_BASE_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api');

const isPublicAuthEndpoint = (path) => {
  const endpoint = path.split('?')[0].replace(/^\/api(?=\/)/, '');
  return /^\/auth\/(?:login(?:-step1)?|register|verify-mfa|resend-mfa|google)$/.test(endpoint);
};

const isLoginEndpoint = (path) => {
  const endpoint = path.split('?')[0].replace(/^\/api(?=\/)/, '');
  return /^\/auth\/login(?:-step1)?$/.test(endpoint);
};

export const createApi = (onUnauthorized) => async (path, options = {}) => {
  const { silent, ...fetchOptions } = options;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...fetchOptions,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...fetchOptions.headers,
    },
  });

  if (silent && (response.status === 404 || response.status === 204)) return null;

  const responseText = await response.text();
  let body;
  try {
    body = responseText ? JSON.parse(responseText) : {};
  } catch {
    if (silent) return null;
    if (isLoginEndpoint(path)) throw new Error('Email or password is invalid');
    throw new Error(`API returned ${response.status} ${response.statusText} instead of JSON`);
  }
  if (!response.ok) {
    if (silent) return null;
    if (isLoginEndpoint(path)) throw new Error('Email or password is invalid');
    const serverMessage = body.error || 'Request failed';
    if (response.status === 401) {
      if (isPublicAuthEndpoint(path)) throw new Error(serverMessage);
      onUnauthorized();
      throw new Error('Your session has expired. Please sign in again.');
    }
    if (response.status === 403) throw new Error(`Access denied: ${serverMessage}`);
    const error = new Error(response.status === 409 ? `Conflict: ${serverMessage}` : serverMessage);
    error.status = response.status;
    error.data = body;
    throw error;
  }
  return body;
};
