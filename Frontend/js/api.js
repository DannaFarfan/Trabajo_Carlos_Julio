(function (global) {
  'use strict';

  const DEFAULT_API_URL = 'http://localhost:3000';
  const STORAGE_KEY = 'fcrud_api_url';

  const HTTP_STATUS_TEXT = {
    200: 'OK',
    201: 'Created',
    204: 'No Content',
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    409: 'Conflict',
    422: 'Unprocessable Entity',
    500: 'Internal Server Error'
  };

  class HttpError extends Error {
    constructor(message, { status, statusText, method, endpoint, url, body = null }) {
      super(message);
      this.name = 'HttpError';
      this.status = status;
      this.statusText = statusText || HTTP_STATUS_TEXT[status] || '';
      this.method = method;
      this.endpoint = endpoint;
      this.url = url;
      this.body = body;
    }
  }

  function getApiUrl() {
    const saved = localStorage.getItem(STORAGE_KEY);
    return (saved || DEFAULT_API_URL).replace(/\/+$/, '');
  }

  function setApiUrl(url) {
    const cleaned = String(url || DEFAULT_API_URL).trim().replace(/\/+$/, '');
    localStorage.setItem(STORAGE_KEY, cleaned || DEFAULT_API_URL);
    return getApiUrl();
  }

  function resetApiUrl() {
    localStorage.removeItem(STORAGE_KEY);
    return DEFAULT_API_URL;
  }

  async function request(endpoint, options = {}) {
    const url = `${getApiUrl()}${endpoint}`;
    const method = String(options.method || 'GET').toUpperCase();
    const config = {
      ...options,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    };

    const response = await fetch(url, config);
    const status = response.status;
    const statusText = response.statusText || HTTP_STATUS_TEXT[status] || '';

    if (!response.ok) {
      let message = `Error HTTP ${status}${statusText ? ` ${statusText}` : ''}`;
      let body = null;
      try {
        body = await response.json();
        if (body && body.error) {
          message = body.error;
        }
      } catch (_) {
        // Ignorar si la respuesta de error no es JSON
      }
      throw new HttpError(message, {
        status,
        statusText,
        method,
        endpoint,
        url,
        body
      });
    }

    let data = null;
    if (status !== 204) {
      const text = await response.text();
      data = text ? JSON.parse(text) : null;
    }

    return {
      data,
      status,
      statusText,
      method,
      endpoint,
      url
    };
  }

  async function list(resource) {
    return request(`/${resource}`);
  }

  async function getById(resource, id) {
    return request(`/${resource}/${encodeURIComponent(id)}`);
  }

  async function create(resource, payload) {
    return request(`/${resource}`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async function update(resource, id, payload) {
    return request(`/${resource}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, id: String(id) })
    });
  }

  async function remove(resource, id) {
    return request(`/${resource}/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  }

  async function loadAll(keys) {
    const results = await Promise.all(
      keys.map(async (key) => {
        const res = await list(key);
        return [key, Array.isArray(res.data) ? res.data : [], res];
      })
    );

    const dbEntries = results.map(([key, data]) => [key, data]);
    const firstRes = results[0]?.[2];

    return {
      data: Object.fromEntries(dbEntries),
      status: firstRes ? firstRes.status : 200,
      statusText: firstRes ? firstRes.statusText : 'OK',
      method: 'GET',
      endpoint: `/${keys.join(', /')}`
    };
  }

  global.ApiService = {
    DEFAULT_API_URL,
    HttpError,
    getApiUrl,
    setApiUrl,
    resetApiUrl,
    list,
    getById,
    create,
    update,
    remove,
    loadAll
  };
})(window);
