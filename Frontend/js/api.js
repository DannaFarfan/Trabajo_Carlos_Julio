(function (global) {
  'use strict';

  const DEFAULT_API_URL = 'http://localhost:3000';
  const STORAGE_KEY = 'fcrud_api_url';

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
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    };

    const response = await fetch(url, config);
    if (!response.ok) {
      let message = `Error HTTP ${response.status}`;
      try {
        const body = await response.json();
        if (body && body.error) message = body.error;
      } catch (_) {
        // Ignorar si no es JSON
      }
      throw new Error(message);
    }

    if (response.status === 204) return null;
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  async function list(resource) {
    return request(`/${resource}`);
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
    const entries = await Promise.all(
      keys.map(async (key) => {
        const data = await list(key);
        return [key, Array.isArray(data) ? data : []];
      })
    );
    return Object.fromEntries(entries);
  }

  global.ApiService = {
    DEFAULT_API_URL,
    getApiUrl,
    setApiUrl,
    resetApiUrl,
    list,
    create,
    update,
    remove,
    loadAll
  };
})(window);
