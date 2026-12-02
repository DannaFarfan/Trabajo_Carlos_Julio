(function (global) {
  'use strict';

  const LOG_STORAGE_KEY = 'fcrud_operation_logs';
  const MAX_LOGS = 200;
  const listeners = new Set();

  let memoryFallback = [];

  function readStorage() {
    try {
      const raw = localStorage.getItem(LOG_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [...memoryFallback];
    }
  }

  function writeStorage(logs) {
    const trimmed = logs.slice(0, MAX_LOGS);
    memoryFallback = trimmed;
    try {
      localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(trimmed));
    } catch (_) {
      // Si localStorage falla o está lleno, se conserva en memoria
    }
    return trimmed;
  }

  function notify(logs) {
    listeners.forEach((fn) => {
      try {
        fn(logs);
      } catch (_) {
        // Evitar que un suscriptor rompa al logger
      }
    });
  }

  function formatDateParts(date) {
    const pad = (n) => String(n).padStart(2, '0');
    const datePart = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const timePart = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
    return {
      dateLabel: `${datePart} ${timePart}`,
      timeLabel: timePart
    };
  }

  function emitConsole(entry) {
    const prefix = `[${entry.timeLabel}] [${entry.level.toUpperCase()}] [${entry.method} ${entry.endpoint}]`;
    const payload = {
      operacion: entry.operation,
      codigo: entry.status ? `${entry.status} ${entry.statusText}`.trim() : entry.statusText,
      mensaje: entry.message,
      detalles: entry.details || null
    };

    if (entry.level === 'error') {
      console.error(prefix, payload);
    } else if (entry.level === 'warning') {
      console.warn(prefix, payload);
    } else {
      console.info(prefix, payload);
    }
  }

  function record({
    level = 'info',
    category = 'HTTP',
    operation = 'Operación',
    method = 'GET',
    endpoint = '/',
    status = null,
    statusText = '',
    message = '',
    details = null
  }) {
    const now = new Date();
    const { dateLabel, timeLabel } = formatDateParts(now);

    const entry = {
      id: `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: now.toISOString(),
      dateLabel,
      timeLabel,
      level,
      category,
      operation,
      method: String(method || 'SISTEMA').toUpperCase(),
      endpoint: String(endpoint || '/'),
      status: status !== undefined && status !== null ? Number(status) : null,
      statusText: String(statusText || ''),
      message: String(message || ''),
      details: details || null
    };

    const current = readStorage();
    const updated = writeStorage([entry, ...current]);
    emitConsole(entry);
    notify(updated);
    return entry;
  }

  function logOperation(entry) {
    return record({
      level: 'success',
      category: 'HTTP',
      ...entry
    });
  }

  function logError(entry) {
    return record({
      level: 'error',
      category: 'SISTEMA',
      ...entry
    });
  }

  function getLogs() {
    return readStorage();
  }

  function getStats() {
    const logs = readStorage();
    let success = 0;
    let warnings = 0;
    let errors = 0;

    for (const item of logs) {
      if (item.level === 'error') errors += 1;
      else if (item.level === 'warning') warnings += 1;
      else success += 1;
    }

    return {
      total: logs.length,
      success,
      warnings,
      errors,
      errorsAndWarnings: errors + warnings
    };
  }

  function clearLogs() {
    const cleared = writeStorage([]);
    notify(cleared);
    return cleared;
  }

  function exportJson() {
    return JSON.stringify(readStorage(), null, 2);
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  let globalHandlersInstalled = false;
  function installGlobalHandlers() {
    if (globalHandlersInstalled || typeof global.addEventListener !== 'function') return;
    globalHandlersInstalled = true;

    global.addEventListener('error', (event) => {
      logError({
        level: 'error',
        category: 'SISTEMA',
        operation: 'Error de ejecución JS',
        method: 'JS',
        endpoint: event.filename ? event.filename.split('/').pop() : 'window',
        status: null,
        statusText: 'Runtime Error',
        message: event.message || 'Error inesperado en la aplicación',
        details: {
          linea: event.lineno,
          columna: event.colno
        }
      });
    });

    global.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason;
      const msg = reason && reason.message ? reason.message : String(reason || 'Promesa rechazada sin capturar');
      logError({
        level: 'error',
        category: 'SISTEMA',
        operation: 'Promesa no controlada',
        method: 'JS',
        endpoint: 'async',
        status: reason && reason.status ? reason.status : null,
        statusText: reason && reason.statusText ? reason.statusText : 'Unhandled Rejection',
        message: msg
      });
    });
  }

  global.LogService = {
    LOG_STORAGE_KEY,
    MAX_LOGS,
    record,
    logOperation,
    logError,
    getLogs,
    getStats,
    clearLogs,
    exportJson,
    subscribe,
    installGlobalHandlers
  };
})(window);
