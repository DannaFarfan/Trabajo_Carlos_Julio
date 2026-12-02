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

  function getDefaultOperation(method) {
    switch (method) {
      case 'POST':
        return 'Crear registro';
      case 'PUT':
      case 'PATCH':
        return 'Actualizar registro';
      case 'DELETE':
        return 'Eliminar registro';
      default:
        return 'Consultar recurso';
    }
  }

  function getLogger() {
    return global.LogService || null;
  }

  async function request(endpoint, options = {}, meta = {}) {
    const url = `${getApiUrl()}${endpoint}`;
    const method = String(options.method || 'GET').toUpperCase();
    const operation = meta.operation || getDefaultOperation(method);
    const startMs = Date.now();
    const logger = getLogger();

    const config = {
      ...options,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    };

    let response;
    try {
      response = await fetch(url, config);
    } catch (networkError) {
      const durationMs = Date.now() - startMs;
      if (logger) {
        logger.logError({
          level: 'error',
          category: 'RED',
          operation,
          method,
          endpoint,
          status: 0,
          statusText: 'Sin conexión',
          message: `Fallo de red al ejecutar ${method} ${endpoint}: ${networkError.message}`,
          details: {
            url,
            durationMs,
            errorName: networkError.name
          }
        });
      }
      throw networkError;
    }

    const durationMs = Date.now() - startMs;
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

      if (logger) {
        logger.logError({
          level: status >= 500 ? 'error' : 'warning',
          category: 'HTTP',
          operation,
          method,
          endpoint,
          status,
          statusText,
          message: `${operation} falló (${status} ${statusText}): ${message}`,
          details: {
            url,
            durationMs,
            body
          }
        });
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

    if (logger && !meta.skipSuccessLog) {
      logger.logOperation({
        level: 'success',
        category: 'HTTP',
        operation,
        method,
        endpoint,
        status,
        statusText,
        message: `${operation} completada (${status} ${statusText})`,
        details: {
          url,
          durationMs,
          recordId: data && !Array.isArray(data) && data.id !== undefined ? data.id : undefined
        }
      });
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

  async function list(resource, meta = {}) {
    return request(`/${resource}`, {}, {
      operation: meta.operation || `Consultar listado de ${resource}`,
      ...meta
    });
  }

  async function getById(resource, id, meta = {}) {
    return request(`/${resource}/${encodeURIComponent(id)}`, {}, {
      operation: meta.operation || `Consultar ${resource} #${id}`,
      ...meta
    });
  }

  async function create(resource, payload, meta = {}) {
    return request(
      `/${resource}`,
      {
        method: 'POST',
        body: JSON.stringify(payload)
      },
      {
        operation: meta.operation || `Crear en ${resource}`,
        ...meta
      }
    );
  }

  async function update(resource, id, payload, meta = {}) {
    return request(
      `/${resource}/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify({ ...payload, id: String(id) })
      },
      {
        operation: meta.operation || `Actualizar ${resource} #${id}`,
        ...meta
      }
    );
  }

  async function remove(resource, id, meta = {}) {
    return request(
      `/${resource}/${encodeURIComponent(id)}`,
      {
        method: 'DELETE'
      },
      {
        operation: meta.operation || `Eliminar ${resource} #${id}`,
        ...meta
      }
    );
  }

  async function loadAll(keys, meta = {}) {
    const startMs = Date.now();
    const results = await Promise.all(
      keys.map(async (key) => {
        const res = await list(key, {
          skipSuccessLog: true,
          operation: meta.operation || 'Sincronización de entidades'
        });
        return [key, Array.isArray(res.data) ? res.data : [], res];
      })
    );

    const dbEntries = results.map(([key, data]) => [key, data]);
    const firstRes = results[0]?.[2];
    const status = firstRes ? firstRes.status : 200;
    const statusText = firstRes ? firstRes.statusText : 'OK';
    const endpoint = `/${keys.join(', /')}`;

    const logger = getLogger();
    if (logger && !meta.skipSuccessLog) {
      logger.logOperation({
        level: 'success',
        category: 'HTTP',
        operation: meta.operation || 'Consulta general de entidades',
        method: 'GET',
        endpoint,
        status,
        statusText,
        message: `Consulta general completada (${keys.length} recursos cargados)`,
        details: {
          durationMs: Date.now() - startMs
        }
      });
    }

    return {
      data: Object.fromEntries(dbEntries),
      status,
      statusText,
      method: 'GET',
      endpoint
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
