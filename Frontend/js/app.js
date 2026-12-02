(function () {
  'use strict';

  const {
    ENTITY_SCHEMAS,
    ENTITY_KEYS,
    findById,
    formatAprendizLabel,
    formatMatriculaLabel,
    escapeHtml,
    renderStatusBadge,
    renderNotaBadge
  } = window.AppSchemas;

  const Api = window.ApiService;
  const Logger = window.LogService;

  const state = {
    view: 'dashboard',
    connected: false,
    loading: false,
    search: '',
    statusFilter: 'all',
    gradeFilter: 'all',
    logLevelFilter: 'all',
    logMethodFilter: 'all',
    hasProtocolState: false,
    db: {
      programas: [],
      aprendices: [],
      instructores: [],
      cursos: [],
      matriculas: [],
      calificaciones: []
    },
    editing: null, // { entityKey, id } | null
    deleting: null // { entityKey, id } | null
  };

  // DOM References
  const dom = {
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    sidebarNav: document.getElementById('sidebarNav'),
    menuToggleBtn: document.getElementById('menuToggleBtn'),
    viewTitle: document.getElementById('viewTitle'),
    viewDescription: document.getElementById('viewDescription'),
    createBtn: document.getElementById('createBtn'),
    createBtnLabel: document.getElementById('createBtnLabel'),
    refreshBtn: document.getElementById('refreshBtn'),
    mainContent: document.getElementById('mainContent'),
    offlineBanner: document.getElementById('offlineBanner'),
    retryConnectionBtn: document.getElementById('retryConnectionBtn'),
    connectionDot: document.getElementById('connectionDot'),
    connectionText: document.getElementById('connectionText'),
    apiUrlLabel: document.getElementById('apiUrlLabel'),
    apiConfigBtn: document.getElementById('apiConfigBtn'),

    crudModal: document.getElementById('crudModal'),
    crudModalTitle: document.getElementById('crudModalTitle'),
    crudForm: document.getElementById('crudForm'),
    formFields: document.getElementById('formFields'),
    formError: document.getElementById('formError'),
    crudSubmitBtn: document.getElementById('crudSubmitBtn'),

    deleteModal: document.getElementById('deleteModal'),
    deleteMessage: document.getElementById('deleteMessage'),
    deleteDependencyWarning: document.getElementById('deleteDependencyWarning'),
    confirmDeleteBtn: document.getElementById('confirmDeleteBtn'),

    apiModal: document.getElementById('apiModal'),
    apiForm: document.getElementById('apiForm'),
    apiUrlInput: document.getElementById('apiUrlInput'),
    resetApiUrlBtn: document.getElementById('resetApiUrlBtn'),

    protocolCodeBadge: document.getElementById('protocolCodeBadge'),
    protocolEndpoint: document.getElementById('protocolEndpoint'),
    protocolMessage: document.getElementById('protocolMessage'),
    protocolTimestamp: document.getElementById('protocolTimestamp'),
    consultIdForm: document.getElementById('consultIdForm'),
    consultIdInput: document.getElementById('consultIdInput'),
    simulate404Btn: document.getElementById('simulate404Btn'),
    openLogsBtn: document.getElementById('openLogsBtn'),
    protocolErrorCount: document.getElementById('protocolErrorCount'),

    friendlyAlert: document.getElementById('friendlyAlert'),
    friendlyAlertIcon: document.getElementById('friendlyAlertIcon'),
    friendlyAlertTitle: document.getElementById('friendlyAlertTitle'),
    friendlyAlertCode: document.getElementById('friendlyAlertCode'),
    friendlyAlertMessage: document.getElementById('friendlyAlertMessage'),
    friendlyAlertMeta: document.getElementById('friendlyAlertMeta'),
    closeFriendlyAlertBtn: document.getElementById('closeFriendlyAlertBtn'),

    toastContainer: document.getElementById('toastContainer')
  };

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getCurrentTimeLabel() {
    return new Date().toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  function formatHttpLabel(status, statusText) {
    if (!status) return 'SIN CONEXIÓN';
    return statusText ? `${status} ${statusText}` : `HTTP ${status}`;
  }

  function getHttpBadgeClass(status) {
    if (!status) return 'http-error';
    if (status === 201) return 'http-created';
    if (status >= 200 && status < 300) return 'http-ok';
    if (status === 404) return 'http-warning';
    if (status >= 400) return 'http-error';
    return 'http-info';
  }

  function setProtocolFeedback({ status, statusText, method = 'GET', endpoint = '/', message = '' }) {
    state.hasProtocolState = true;
    dom.protocolCodeBadge.textContent = formatHttpLabel(status, statusText);
    dom.protocolCodeBadge.className = `http-badge ${getHttpBadgeClass(status)}`;
    dom.protocolEndpoint.textContent = `${method} ${endpoint}`;
    dom.protocolMessage.textContent = message;
    dom.protocolTimestamp.textContent = getCurrentTimeLabel();
  }

  function showFriendlyAlert({ variant = 'warning', icon = '!', status, statusText, title, message, meta = '' }) {
    dom.friendlyAlert.className = `friendly-alert ${variant === 'success' ? 'is-success' : variant === 'error' ? 'is-error' : ''}`;
    dom.friendlyAlertIcon.textContent = icon;
    dom.friendlyAlertTitle.textContent = title;
    dom.friendlyAlertCode.textContent = formatHttpLabel(status, statusText);
    dom.friendlyAlertCode.className = `http-badge ${getHttpBadgeClass(status)}`;
    dom.friendlyAlertMessage.textContent = message;
    dom.friendlyAlertMeta.textContent = meta;
    dom.friendlyAlertMeta.classList.toggle('hidden', !meta);
    dom.friendlyAlert.classList.remove('hidden');
  }

  function hideFriendlyAlert() {
    dom.friendlyAlert.classList.add('hidden');
  }

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    const variantClass = ['error', 'warning', 'created'].includes(type) ? type : '';
    toast.className = `toast ${variantClass}`.trim();
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  function openModal(modalEl) {
    modalEl.classList.remove('hidden');
  }

  function closeModal(modalEl) {
    modalEl.classList.add('hidden');
  }

  function toggleSidebar(open) {
    const shouldOpen = typeof open === 'boolean' ? open : !dom.sidebar.classList.contains('open');
    dom.sidebar.classList.toggle('open', shouldOpen);
    dom.sidebarBackdrop.classList.toggle('open', shouldOpen);
  }

  function updateConnectionUI() {
    dom.apiUrlLabel.textContent = Api.getApiUrl();
    dom.connectionDot.className = `status-dot ${state.connected ? 'online' : 'offline'}`;
    dom.connectionText.textContent = state.connected ? 'Conectado' : 'Desconectado';
    dom.offlineBanner.classList.toggle('hidden', state.connected);
  }

  function updateCounts() {
    ENTITY_KEYS.forEach((key) => {
      const badge = document.querySelector(`[data-count="${key}"]`);
      if (badge) {
        badge.textContent = String(state.db[key].length);
      }
    });
    updateLogCounters();
  }

  function updateLogCounters() {
    if (!Logger) return;
    const stats = Logger.getStats();
    const issueCount = stats.errorsAndWarnings;
    const badge = document.querySelector('[data-count="logs"]');
    if (badge) {
      badge.textContent = String(issueCount > 0 ? issueCount : stats.total);
      badge.classList.toggle('has-errors', issueCount > 0);
      badge.title = `${issueCount} error(es)/alerta(s) de ${stats.total} operaciones registradas`;
    }
    if (dom.protocolErrorCount) {
      dom.protocolErrorCount.textContent = String(issueCount);
    }
    if (dom.openLogsBtn) {
      dom.openLogsBtn.classList.toggle('has-log-errors', issueCount > 0);
    }
  }

  function setView(viewKey) {
    state.view = viewKey;
    state.search = '';
    state.statusFilter = 'all';
    state.gradeFilter = 'all';
    state.logLevelFilter = 'all';
    state.logMethodFilter = 'all';

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewKey);
    });

    if (viewKey === 'dashboard') {
      dom.viewTitle.textContent = 'Resumen General';
      dom.viewDescription.textContent = 'Vista consolidada de los datos académicos en message.json';
      dom.createBtn.classList.add('hidden');
    } else if (viewKey === 'logs') {
      dom.viewTitle.textContent = 'Registro Automático de Logs';
      dom.viewDescription.textContent = 'Auditoría automática de errores (404, red, validación) y operaciones ejecutadas en el CRUD.';
      dom.createBtn.classList.add('hidden');
    } else {
      const schema = ENTITY_SCHEMAS[viewKey];
      dom.viewTitle.textContent = schema.title;
      dom.viewDescription.textContent = schema.description;
      dom.createBtnLabel.textContent = `Nuevo ${schema.singular.toLowerCase()}`;
      dom.createBtn.classList.remove('hidden');
    }

    toggleSidebar(false);
    render();
  }

  async function syncData(options = false) {
    const opts = typeof options === 'boolean' ? { silent: options, updateProtocol: !options } : options;
    const silent = Boolean(opts.silent);
    const updateProtocol = opts.updateProtocol !== undefined ? Boolean(opts.updateProtocol) : !silent;
    const skipSuccessLog = opts.skipSuccessLog !== undefined ? Boolean(opts.skipSuccessLog) : false;

    state.loading = true;
    try {
      const res = await Api.loadAll(ENTITY_KEYS, {
        skipSuccessLog,
        operation: silent ? 'Sincronización inicial de entidades' : 'Actualización manual de datos'
      });
      state.db = res.data;
      state.connected = true;
      updateCounts();
      updateConnectionUI();
      render();

      const httpLabel = formatHttpLabel(res.status, res.statusText);
      if (updateProtocol || !state.hasProtocolState) {
        setProtocolFeedback({
          status: res.status,
          statusText: res.statusText,
          method: res.method,
          endpoint: state.view === 'dashboard' ? '/calificaciones (y entidades)' : `/${state.view}`,
          message: 'Consulta exitosa: datos académicos cargados desde el servidor.'
        });
      }

      if (!silent) {
        showToast(`${httpLabel} — Consulta de datos completada`);
      }
    } catch (error) {
      if (error instanceof Api.HttpError) {
        state.connected = true;
        updateConnectionUI();
        render();
        const httpLabel = formatHttpLabel(error.status, error.statusText);
        setProtocolFeedback({
          status: error.status,
          statusText: error.statusText,
          method: error.method,
          endpoint: error.endpoint,
          message: `El servidor respondió con ${httpLabel}: ${error.message}`
        });
        if (!silent) {
          showToast(`${httpLabel} — ${error.message}`, error.status === 404 ? 'warning' : 'error');
        }
      } else {
        state.connected = false;
        updateConnectionUI();
        render();
        setProtocolFeedback({
          status: 0,
          statusText: 'Sin conexión',
          method: 'GET',
          endpoint: Api.getApiUrl(),
          message: `No se pudo conectar con el servidor (${error.message}).`
        });
        if (!silent) {
          showToast(`Error de conexión: ${error.message}`, 'error');
        }
      }
    } finally {
      state.loading = false;
    }
  }

  // Dashboard Renderer
  function renderDashboard() {
    const { programas, aprendices, instructores, cursos, matriculas, calificaciones } = state.db;

    const programasActivos = programas.filter((p) => Boolean(p.estado)).length;
    const aprendicesActivos = aprendices.filter((a) => String(a.estado).toLowerCase() === 'activo').length;
    const instructoresActivos = instructores.filter((i) => Boolean(i.estado)).length;
    const cursosDisponibles = cursos.filter((c) => String(c.estado).toLowerCase() === 'disponible').length;
    const matriculasActivas = matriculas.filter((m) => String(m.estado).toLowerCase() === 'matriculado').length;

    const promedioNotas =
      calificaciones.length > 0
        ? (calificaciones.reduce((acc, c) => acc + Number(c.nota || 0), 0) / calificaciones.length).toFixed(2)
        : '—';
    const notasBajasCount = calificaciones.filter((c) => Number(c.nota) < 3.0).length;

    const recentMatriculas = [...matriculas].slice(-5).reverse();
    const recentCalificaciones = [...calificaciones].slice(-5).reverse();

    dom.mainContent.innerHTML = `
      <section class="stats-grid">
        <article class="stat-card" data-nav="programas">
          <div class="stat-card-top">
            <span class="stat-label">Programas</span>
            <span class="stat-pill">${programasActivos} activos</span>
          </div>
          <div class="stat-value">${programas.length}</div>
          <div class="stat-meta">Ver y gestionar programas →</div>
        </article>

        <article class="stat-card" data-nav="aprendices">
          <div class="stat-card-top">
            <span class="stat-label">Aprendices</span>
            <span class="stat-pill">${aprendicesActivos} activos</span>
          </div>
          <div class="stat-value">${aprendices.length}</div>
          <div class="stat-meta">Ver y gestionar aprendices →</div>
        </article>

        <article class="stat-card" data-nav="instructores">
          <div class="stat-card-top">
            <span class="stat-label">Instructores</span>
            <span class="stat-pill">${instructoresActivos} activos</span>
          </div>
          <div class="stat-value">${instructores.length}</div>
          <div class="stat-meta">Ver y gestionar instructores →</div>
        </article>

        <article class="stat-card" data-nav="cursos">
          <div class="stat-card-top">
            <span class="stat-label">Cursos</span>
            <span class="stat-pill">${cursosDisponibles} disponibles</span>
          </div>
          <div class="stat-value">${cursos.length}</div>
          <div class="stat-meta">Ver y gestionar cursos →</div>
        </article>

        <article class="stat-card" data-nav="matriculas">
          <div class="stat-card-top">
            <span class="stat-label">Matrículas</span>
            <span class="stat-pill">${matriculasActivas} activas</span>
          </div>
          <div class="stat-value">${matriculas.length}</div>
          <div class="stat-meta">Ver y gestionar matrículas →</div>
        </article>

        <article class="stat-card" data-nav="calificaciones">
          <div class="stat-card-top">
            <span class="stat-label">Calificaciones</span>
            <span class="stat-pill">Prom: ${promedioNotas}${notasBajasCount > 0 ? ` · ${notasBajasCount} &lt; 3.0` : ''}</span>
          </div>
          <div class="stat-value">${calificaciones.length}</div>
          <div class="stat-meta">Ver y gestionar notas →</div>
        </article>
      </section>

      <section class="dashboard-panels">
        <article class="panel-card">
          <div class="panel-header">
            <h3 class="panel-title">Últimas Matrículas</h3>
            <button type="button" class="btn btn-sm btn-secondary" data-nav="matriculas">Ver todas</button>
          </div>
          <div class="panel-body">
            ${
              recentMatriculas.length === 0
                ? '<div class="empty-state"><p>No hay matrículas registradas.</p></div>'
                : `<ul class="mini-list">
                    ${recentMatriculas
                      .map((m) => {
                        const aprendiz = findById(aprendices, m.aprendizId);
                        const curso = findById(cursos, m.cursoId);
                        return `
                          <li class="mini-list-item">
                            <div>
                              <div class="mini-primary">${escapeHtml(aprendiz ? formatAprendizLabel(aprendiz) : `Aprendiz #${m.aprendizId}`)}</div>
                              <div class="mini-secondary">${escapeHtml(curso ? curso.nombre : `Curso #${m.cursoId}`)} · ${escapeHtml(m.fechaMatricula)}</div>
                            </div>
                            ${renderStatusBadge(m.estado)}
                          </li>
                        `;
                      })
                      .join('')}
                  </ul>`
            }
          </div>
        </article>

        <article class="panel-card">
          <div class="panel-header">
            <h3 class="panel-title">Últimas Calificaciones</h3>
            <button type="button" class="btn btn-sm btn-secondary" data-nav="calificaciones">Ver todas</button>
          </div>
          <div class="panel-body">
            ${
              recentCalificaciones.length === 0
                ? '<div class="empty-state"><p>No hay calificaciones registradas.</p></div>'
                : `<ul class="mini-list">
                    ${recentCalificaciones
                      .map((c) => {
                        const mat = findById(matriculas, c.matriculaId);
                        const matLabel = mat ? formatMatriculaLabel(mat, state.db) : `Matrícula #${c.matriculaId}`;
                        const isLow = Number(c.nota) < 3.0;
                        return `
                          <li class="mini-list-item ${isLow ? 'mini-list-item-alert' : ''}">
                            <div>
                              <div class="mini-primary">${escapeHtml(matLabel)}</div>
                              <div class="mini-secondary">${escapeHtml(c.observacion)} · ${escapeHtml(c.fecha)}</div>
                            </div>
                            ${renderNotaBadge(c.nota)}
                          </li>
                        `;
                      })
                      .join('')}
                  </ul>`
            }
          </div>
        </article>
      </section>
    `;

    dom.mainContent.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => setView(el.dataset.nav));
    });
  }

  function getFilteredItems(schema) {
    const items = state.db[schema.key] || [];
    const term = state.search.trim().toLowerCase();

    return items.filter((item) => {
      if (schema.statusField && state.statusFilter !== 'all') {
        if (schema.statusType === 'boolean') {
          const expected = state.statusFilter === 'true';
          if (Boolean(item[schema.statusField]) !== expected) return false;
        } else if (String(item[schema.statusField]) !== state.statusFilter) {
          return false;
        }
      }

      if (schema.gradeFilter && state.gradeFilter !== 'all') {
        const notaNum = Number(item.nota);
        if (state.gradeFilter === 'low' && !(notaNum < 3.0)) return false;
        if (state.gradeFilter === 'pass' && !(notaNum >= 3.0)) return false;
      }

      if (!term) return true;

      const rawText = Object.values(item)
        .map((v) => String(v ?? ''))
        .join(' ');
      const extraText = schema.columns
        .map((col) => (col.getSearchValue ? col.getSearchValue(item, state.db) : ''))
        .join(' ');

      return `${rawText} ${extraText}`.toLowerCase().includes(term);
    });
  }

  function renderEntityView(entityKey) {
    const schema = ENTITY_SCHEMAS[entityKey];
    const filteredItems = getFilteredItems(schema);

    const statusFilterHtml = schema.statusField
      ? `
        <select id="statusFilterSelect" class="filter-select" aria-label="Filtrar por estado">
          <option value="all">Todos los estados</option>
          ${
            schema.statusType === 'boolean'
              ? `
                <option value="true" ${state.statusFilter === 'true' ? 'selected' : ''}>Activo</option>
                <option value="false" ${state.statusFilter === 'false' ? 'selected' : ''}>Inactivo</option>
              `
              : (schema.statusOptions || [])
                  .map(
                    (opt) =>
                      `<option value="${escapeHtml(opt)}" ${state.statusFilter === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`
                  )
                  .join('')
          }
        </select>
      `
      : '';

    const gradeFilterHtml = schema.gradeFilter
      ? `
        <select id="gradeFilterSelect" class="filter-select" aria-label="Filtrar por nota">
          <option value="all" ${state.gradeFilter === 'all' ? 'selected' : ''}>Todas las notas</option>
          <option value="low" ${state.gradeFilter === 'low' ? 'selected' : ''}>Notas inferiores a 3.0 (Alerta)</option>
          <option value="pass" ${state.gradeFilter === 'pass' ? 'selected' : ''}>Notas aprobadas (≥ 3.0)</option>
        </select>
      `
      : '';

    const lowGradesCount = schema.gradeFilter
      ? state.db[entityKey].filter((item) => Number(item.nota) < 3.0).length
      : 0;
    const lowGradeSummaryHtml =
      schema.gradeFilter && lowGradesCount > 0
        ? `<span class="low-grade-summary-pill">⚠ ${lowGradesCount} nota${lowGradesCount === 1 ? '' : 's'} inferior${lowGradesCount === 1 ? '' : 'es'} a 3.0</span>`
        : '';

    const tableContentHtml =
      filteredItems.length === 0
        ? `
          <div class="empty-state">
            <h4>Sin registros para mostrar</h4>
            <p>${
              state.db[entityKey].length === 0
                ? `Aún no hay ${schema.title.toLowerCase()} registrados.`
                : 'No se encontraron coincidencias con los filtros actuales.'
            }</p>
            <button type="button" class="btn btn-primary" id="emptyCreateBtn">
              Crear ${escapeHtml(schema.singular.toLowerCase())}
            </button>
          </div>
        `
        : `
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  ${schema.columns.map((col) => `<th>${escapeHtml(col.label)}</th>`).join('')}
                  <th class="text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                ${filteredItems
                  .map(
                    (item) => {
                      const rowClass = schema.getRowClass ? schema.getRowClass(item) : '';
                      return `
                    <tr class="${escapeHtml(rowClass)}">
                      ${schema.columns
                        .map((col) => {
                          const content = col.render
                            ? col.render(item, state.db)
                            : escapeHtml(item[col.key] ?? '');
                          return `<td>${content}</td>`;
                        })
                        .join('')}
                      <td>
                        <div class="actions-cell">
                          <button type="button" class="icon-btn edit" data-action="edit" data-id="${escapeHtml(item.id)}" title="Editar">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                          <button type="button" class="icon-btn delete" data-action="delete" data-id="${escapeHtml(item.id)}" title="Eliminar">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              <line x1="10" y1="11" x2="10" y2="17" />
                              <line x1="14" y1="11" x2="14" y2="17" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  `;
                    }
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `;

    dom.mainContent.innerHTML = `
      <section class="surface-card">
        <div class="table-toolbar">
          <div class="toolbar-filters">
            <div class="search-box">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                id="searchInput"
                placeholder="Buscar en ${escapeHtml(schema.title.toLowerCase())}..."
                value="${escapeHtml(state.search)}"
              />
            </div>
            ${statusFilterHtml}
            ${gradeFilterHtml}
          </div>
          <div class="toolbar-right">
            ${lowGradeSummaryHtml}
            <span class="results-count">${filteredItems.length} de ${state.db[entityKey].length} registros</span>
          </div>
        </div>
        ${tableContentHtml}
      </section>
    `;

    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.search = e.target.value;
        const cursorPos = e.target.selectionStart;
        renderEntityView(entityKey);
        const restored = document.getElementById('searchInput');
        if (restored) {
          restored.focus();
          restored.setSelectionRange(cursorPos, cursorPos);
        }
      });
    }

    const statusSelect = document.getElementById('statusFilterSelect');
    if (statusSelect) {
      statusSelect.addEventListener('change', (e) => {
        state.statusFilter = e.target.value;
        renderEntityView(entityKey);
      });
    }

    const gradeSelect = document.getElementById('gradeFilterSelect');
    if (gradeSelect) {
      gradeSelect.addEventListener('change', (e) => {
        state.gradeFilter = e.target.value;
        renderEntityView(entityKey);
      });
    }

    const emptyCreateBtn = document.getElementById('emptyCreateBtn');
    if (emptyCreateBtn) {
      emptyCreateBtn.addEventListener('click', () => openCrudModal(entityKey, null));
    }

    dom.mainContent.querySelectorAll('[data-action="edit"]').forEach((btn) => {
      btn.addEventListener('click', () => openCrudModal(entityKey, btn.dataset.id));
    });

    dom.mainContent.querySelectorAll('[data-action="delete"]').forEach((btn) => {
      btn.addEventListener('click', () => openDeleteModal(entityKey, btn.dataset.id));
    });
  }

  function getLogLevelBadge(level) {
    if (level === 'error') return '<span class="log-level-badge error">Error</span>';
    if (level === 'warning') return '<span class="log-level-badge warning">Alerta</span>';
    return '<span class="log-level-badge success">Exitoso</span>';
  }

  function renderLogsView() {
    const allLogs = Logger ? Logger.getLogs() : [];
    const stats = Logger ? Logger.getStats() : { total: 0, success: 0, warnings: 0, errors: 0 };
    const term = state.search.trim().toLowerCase();

    const filteredLogs = allLogs.filter((entry) => {
      if (state.logLevelFilter === 'issues' && !['error', 'warning'].includes(entry.level)) return false;
      if (state.logLevelFilter === 'error' && entry.level !== 'error') return false;
      if (state.logLevelFilter === 'warning' && entry.level !== 'warning') return false;
      if (state.logLevelFilter === 'success' && !['success', 'info'].includes(entry.level)) return false;

      if (state.logMethodFilter !== 'all' && entry.method !== state.logMethodFilter) return false;

      if (!term) return true;
      const searchable = [
        entry.dateLabel,
        entry.level,
        entry.category,
        entry.operation,
        entry.method,
        entry.endpoint,
        entry.status,
        entry.statusText,
        entry.message
      ]
        .join(' ')
        .toLowerCase();
      return searchable.includes(term);
    });

    const tableHtml =
      filteredLogs.length === 0
        ? `
          <div class="empty-state">
            <h4>Sin registros de logs para mostrar</h4>
            <p>${
              allLogs.length === 0
                ? 'Las operaciones HTTP y los errores capturados se registrarán aquí automáticamente.'
                : 'No hay entradas que coincidan con los filtros seleccionados.'
            }</p>
          </div>
        `
        : `
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Nivel</th>
                  <th>Operación</th>
                  <th>Método / Endpoint</th>
                  <th>Código</th>
                  <th>Mensaje y detalles</th>
                </tr>
              </thead>
              <tbody>
                ${filteredLogs
                  .map((entry) => {
                    const rowClass =
                      entry.level === 'error'
                        ? 'log-row-error'
                        : entry.level === 'warning'
                          ? 'log-row-warning'
                          : '';
                    const codeText = entry.status !== null
                      ? formatHttpLabel(entry.status, entry.statusText)
                      : escapeHtml(entry.statusText || 'N/A');
                    const badgeClass = entry.status !== null ? getHttpBadgeClass(entry.status) : 'http-error';
                    const durationText =
                      entry.details && entry.details.durationMs !== undefined
                        ? `${entry.details.durationMs} ms`
                        : '';
                    const extraMeta = [
                      durationText ? `Duración: ${durationText}` : '',
                      entry.details && entry.details.recordId !== undefined ? `ID: ${entry.details.recordId}` : ''
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    return `
                      <tr class="${rowClass}">
                        <td><span class="cell-id">${escapeHtml(entry.dateLabel)}</span></td>
                        <td>${getLogLevelBadge(entry.level)}</td>
                        <td>
                          <div class="cell-strong">${escapeHtml(entry.operation)}</div>
                          <div class="cell-muted">${escapeHtml(entry.category)}</div>
                        </td>
                        <td>
                          <code class="protocol-endpoint">${escapeHtml(entry.method)} ${escapeHtml(entry.endpoint)}</code>
                        </td>
                        <td><span class="http-badge ${badgeClass}">${escapeHtml(codeText)}</span></td>
                        <td>
                          <div>${escapeHtml(entry.message)}</div>
                          ${extraMeta ? `<div class="log-meta-line">${escapeHtml(extraMeta)}</div>` : ''}
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        `;

    dom.mainContent.innerHTML = `
      <section class="stats-grid">
        <article class="stat-card stat-card-static">
          <div class="stat-card-top">
            <span class="stat-label">Total Operaciones</span>
            <span class="stat-pill">Automático</span>
          </div>
          <div class="stat-value">${stats.total}</div>
          <div class="stat-meta">Historial almacenado (máx. 200)</div>
        </article>

        <article class="stat-card stat-card-static">
          <div class="stat-card-top">
            <span class="stat-label">Exitosas (2xx)</span>
            <span class="stat-pill">200 / 201</span>
          </div>
          <div class="stat-value">${stats.success}</div>
          <div class="stat-meta">Consultas, registros y cambios</div>
        </article>

        <article class="stat-card stat-card-static">
          <div class="stat-card-top">
            <span class="stat-label">Alertas (404 / Validación)</span>
            <span class="stat-pill">4xx / UI</span>
          </div>
          <div class="stat-value">${stats.warnings}</div>
          <div class="stat-meta">Recursos inexistentes o datos inválidos</div>
        </article>

        <article class="stat-card stat-card-static">
          <div class="stat-card-top">
            <span class="stat-label">Errores Críticos / Red</span>
            <span class="stat-pill">5xx / Red</span>
          </div>
          <div class="stat-value">${stats.errors}</div>
          <div class="stat-meta">Fallos de conexión o servidor</div>
        </article>
      </section>

      <section class="surface-card">
        <div class="table-toolbar">
          <div class="toolbar-filters">
            <div class="search-box">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                id="logSearchInput"
                placeholder="Buscar en logs (endpoint, código, error...)"
                value="${escapeHtml(state.search)}"
              />
            </div>

            <select id="logLevelFilter" class="filter-select" aria-label="Filtrar por nivel">
              <option value="all" ${state.logLevelFilter === 'all' ? 'selected' : ''}>Todos los niveles</option>
              <option value="issues" ${state.logLevelFilter === 'issues' ? 'selected' : ''}>Solo errores y alertas</option>
              <option value="error" ${state.logLevelFilter === 'error' ? 'selected' : ''}>Errores críticos / Red</option>
              <option value="warning" ${state.logLevelFilter === 'warning' ? 'selected' : ''}>Alertas (404 / Validación)</option>
              <option value="success" ${state.logLevelFilter === 'success' ? 'selected' : ''}>Operaciones exitosas</option>
            </select>

            <select id="logMethodFilter" class="filter-select" aria-label="Filtrar por método">
              <option value="all" ${state.logMethodFilter === 'all' ? 'selected' : ''}>Todos los métodos</option>
              <option value="GET" ${state.logMethodFilter === 'GET' ? 'selected' : ''}>GET</option>
              <option value="POST" ${state.logMethodFilter === 'POST' ? 'selected' : ''}>POST</option>
              <option value="PUT" ${state.logMethodFilter === 'PUT' ? 'selected' : ''}>PUT</option>
              <option value="DELETE" ${state.logMethodFilter === 'DELETE' ? 'selected' : ''}>DELETE</option>
              <option value="UI" ${state.logMethodFilter === 'UI' ? 'selected' : ''}>UI (Validación)</option>
            </select>
          </div>

          <div class="toolbar-right">
            <button type="button" id="exportLogsBtn" class="btn btn-sm btn-secondary" ${allLogs.length === 0 ? 'disabled' : ''}>
              Exportar JSON
            </button>
            <button type="button" id="clearLogsBtn" class="btn btn-sm btn-danger" ${allLogs.length === 0 ? 'disabled' : ''}>
              Limpiar logs
            </button>
            <span class="results-count">${filteredLogs.length} de ${allLogs.length} logs</span>
          </div>
        </div>
        ${tableHtml}
      </section>
    `;

    const logSearchInput = document.getElementById('logSearchInput');
    if (logSearchInput) {
      logSearchInput.addEventListener('input', (e) => {
        state.search = e.target.value;
        const pos = e.target.selectionStart;
        renderLogsView();
        const restored = document.getElementById('logSearchInput');
        if (restored) {
          restored.focus();
          restored.setSelectionRange(pos, pos);
        }
      });
    }

    const logLevelFilter = document.getElementById('logLevelFilter');
    if (logLevelFilter) {
      logLevelFilter.addEventListener('change', (e) => {
        state.logLevelFilter = e.target.value;
        renderLogsView();
      });
    }

    const logMethodFilter = document.getElementById('logMethodFilter');
    if (logMethodFilter) {
      logMethodFilter.addEventListener('change', (e) => {
        state.logMethodFilter = e.target.value;
        renderLogsView();
      });
    }

    const exportLogsBtn = document.getElementById('exportLogsBtn');
    if (exportLogsBtn && Logger) {
      exportLogsBtn.addEventListener('click', () => {
        const blob = new Blob([Logger.exportJson()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `logs-crud-${getTodayISO()}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        showToast('Logs exportados en formato JSON');
      });
    }

    const clearLogsBtn = document.getElementById('clearLogsBtn');
    if (clearLogsBtn && Logger) {
      clearLogsBtn.addEventListener('click', () => {
        Logger.clearLogs();
        showToast('Registro de logs limpiado');
      });
    }
  }

  function render() {
    if (state.view === 'dashboard') {
      renderDashboard();
    } else if (state.view === 'logs') {
      renderLogsView();
    } else {
      renderEntityView(state.view);
    }
  }

  // Modal Crear / Editar
  function openCrudModal(entityKey, id = null) {
    const schema = ENTITY_SCHEMAS[entityKey];
    const record = id ? findById(state.db[entityKey], id) : null;
    state.editing = { entityKey, id: record ? record.id : null };

    dom.crudModalTitle.textContent = record
      ? `Editar ${schema.singular} #${record.id}`
      : `Nuevo ${schema.singular}`;
    dom.crudSubmitBtn.textContent = record ? 'Guardar cambios' : 'Crear registro';
    dom.formError.classList.add('hidden');
    dom.formError.textContent = '';

    dom.formFields.innerHTML = schema.fields
      .map((field) => {
        const inputId = `field_${field.name}`;
        let currentValue = '';
        if (record && record[field.name] !== undefined && record[field.name] !== null) {
          currentValue = record[field.name];
        } else if (field.defaultValue !== undefined) {
          currentValue = field.defaultValue;
        } else if (field.defaultToday) {
          currentValue = getTodayISO();
        }

        const wrapperClass = `form-field ${field.fullWidth ? 'full-width' : ''}`;
        const requiredMark = field.required ? '<span class="required-mark">*</span>' : '';
        let controlHtml = '';

        if (field.type === 'textarea') {
          controlHtml = `
            <textarea
              id="${inputId}"
              name="${field.name}"
              placeholder="${escapeHtml(field.placeholder || '')}"
              ${field.required ? 'required' : ''}
            >${escapeHtml(currentValue)}</textarea>
          `;
        } else if (field.type === 'boolean') {
          const boolStr = String(Boolean(currentValue));
          controlHtml = `
            <select id="${inputId}" name="${field.name}" ${field.required ? 'required' : ''}>
              <option value="true" ${boolStr === 'true' ? 'selected' : ''}>Activo</option>
              <option value="false" ${boolStr === 'false' ? 'selected' : ''}>Inactivo</option>
            </select>
          `;
        } else if (field.type === 'select') {
          const options = [...field.options];
          if (currentValue && !options.includes(String(currentValue))) {
            options.unshift(String(currentValue));
          }
          controlHtml = `
            <select id="${inputId}" name="${field.name}" ${field.required ? 'required' : ''}>
              ${options
                .map(
                  (opt) =>
                    `<option value="${escapeHtml(opt)}" ${String(currentValue) === String(opt) ? 'selected' : ''}>${escapeHtml(opt)}</option>`
                )
                .join('')}
            </select>
          `;
        } else if (field.type === 'relation') {
          const relList = state.db[field.relationEntity] || [];
          const hasSelection = currentValue !== '' && currentValue !== null && currentValue !== undefined;
          controlHtml = `
            <select id="${inputId}" name="${field.name}" ${field.required ? 'required' : ''}>
              <option value="">Seleccione una opción...</option>
              ${relList
                .map((relItem) => {
                  const selected = hasSelection && String(relItem.id) === String(currentValue) ? 'selected' : '';
                  const label = field.getOptionLabel(relItem, state.db);
                  return `<option value="${escapeHtml(relItem.id)}" ${selected}>${escapeHtml(label)}</option>`;
                })
                .join('')}
            </select>
          `;
        } else {
          const attrs = [
            `type="${field.type}"`,
            `id="${inputId}"`,
            `name="${field.name}"`,
            `value="${escapeHtml(currentValue)}"`,
            field.placeholder ? `placeholder="${escapeHtml(field.placeholder)}"` : '',
            field.min !== undefined ? `min="${field.min}"` : '',
            field.max !== undefined ? `max="${field.max}"` : '',
            field.step !== undefined ? `step="${field.step}"` : '',
            field.required ? 'required' : ''
          ]
            .filter(Boolean)
            .join(' ');
          controlHtml = `<input ${attrs} />`;
        }

        return `
          <div class="${wrapperClass}">
            <label for="${inputId}">${escapeHtml(field.label)} ${requiredMark}</label>
            ${controlHtml}
          </div>
        `;
      })
      .join('');

    openModal(dom.crudModal);
  }

  function buildPayloadFromForm(schema) {
    const payload = {};
    const errors = [];

    for (const field of schema.fields) {
      const input = dom.crudForm.elements.namedItem(field.name);
      const raw = input ? String(input.value).trim() : '';

      if (field.required && raw === '') {
        errors.push(`El campo "${field.label}" es obligatorio.`);
        continue;
      }

      if (field.type === 'number') {
        const num = Number(raw);
        if (Number.isNaN(num)) {
          errors.push(`El campo "${field.label}" debe ser numérico.`);
          continue;
        }
        if (field.min !== undefined && num < field.min) {
          errors.push(`"${field.label}" debe ser mayor o igual a ${field.min}.`);
          continue;
        }
        if (field.max !== undefined && num > field.max) {
          errors.push(`"${field.label}" debe ser menor o igual a ${field.max}.`);
          continue;
        }
        payload[field.name] = num;
      } else if (field.type === 'boolean') {
        payload[field.name] = raw === 'true';
      } else if (field.type === 'relation' && field.valueType === 'autoId') {
        payload[field.name] = /^\d+$/.test(raw) ? Number(raw) : raw;
      } else if (field.type === 'email' && raw !== '') {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(raw)) {
          errors.push(`Ingresa un correo válido en "${field.label}".`);
          continue;
        }
        payload[field.name] = raw;
      } else {
        payload[field.name] = raw;
      }
    }

    return { payload, errors };
  }

  async function handleCrudSubmit(e) {
    e.preventDefault();
    if (!state.editing) return;

    const { entityKey, id } = state.editing;
    const schema = ENTITY_SCHEMAS[entityKey];
    const { payload, errors } = buildPayloadFromForm(schema);

    if (errors.length > 0) {
      dom.formError.textContent = errors[0];
      dom.formError.classList.remove('hidden');
      if (Logger) {
        Logger.logError({
          level: 'warning',
          category: 'VALIDACIÓN',
          operation: id ? `Validar edición de ${schema.singular}` : `Validar creación de ${schema.singular}`,
          method: 'UI',
          endpoint: `/${entityKey}${id ? `/${id}` : ''}`,
          status: null,
          statusText: 'Validation Error',
          message: errors[0],
          details: { totalErrors: errors.length, errors }
        });
      }
      return;
    }

    dom.crudSubmitBtn.disabled = true;
    try {
      if (id) {
        const res = await Api.update(entityKey, id, payload, {
          operation: `Actualizar ${schema.singular} #${id}`
        });
        const httpLabel = formatHttpLabel(res.status, res.statusText);
        setProtocolFeedback({
          status: res.status,
          statusText: res.statusText,
          method: res.method,
          endpoint: res.endpoint,
          message: `${schema.singular} #${id} actualizado correctamente en el servidor.`
        });
        showToast(`${httpLabel} — ${schema.singular} actualizado correctamente`);
      } else {
        const res = await Api.create(entityKey, payload, {
          operation: `Crear ${schema.singular}`
        });
        const httpLabel = formatHttpLabel(res.status, res.statusText);
        const createdId = res.data && res.data.id !== undefined ? ` #${res.data.id}` : '';
        setProtocolFeedback({
          status: res.status,
          statusText: res.statusText,
          method: res.method,
          endpoint: res.endpoint,
          message: `Nuevo ${schema.singular.toLowerCase()}${createdId} registrado correctamente en el servidor.`
        });
        showToast(`${httpLabel} — ${schema.singular} creado correctamente`, res.status === 201 ? 'created' : 'success');
      }
      closeModal(dom.crudModal);
      await syncData({ silent: true, updateProtocol: false, skipSuccessLog: true });
    } catch (error) {
      if (error instanceof Api.HttpError) {
        const httpLabel = formatHttpLabel(error.status, error.statusText);
        setProtocolFeedback({
          status: error.status,
          statusText: error.statusText,
          method: error.method,
          endpoint: error.endpoint,
          message: `Error al guardar (${httpLabel}): ${error.message}`
        });
        dom.formError.textContent = `${httpLabel}: ${error.message}`;
        if (error.status === 404) {
          showFriendlyAlert({
            variant: 'warning',
            icon: '404',
            status: error.status,
            statusText: error.statusText,
            title: 'Recurso no encontrado al actualizar',
            message: `El registro #${id} de ${schema.title.toLowerCase()} ya no existe en el servidor.`,
            meta: `${error.method} ${error.endpoint}`
          });
        }
      } else {
        dom.formError.textContent = `No se pudo guardar: ${error.message}`;
      }
      dom.formError.classList.remove('hidden');
    } finally {
      dom.crudSubmitBtn.disabled = false;
    }
  }

  // Modal Eliminar
  function openDeleteModal(entityKey, id) {
    const schema = ENTITY_SCHEMAS[entityKey];
    const record = findById(state.db[entityKey], id);
    if (!record) return;

    state.deleting = { entityKey, id: record.id };
    const title = schema.getRecordTitle ? schema.getRecordTitle(record, state.db) : `#${record.id}`;
    dom.deleteMessage.textContent = `¿Estás seguro de que deseas eliminar el registro "${title}"? Esta acción no se puede deshacer.`;

    const depWarning = schema.getDependencies ? schema.getDependencies(record.id, state.db) : null;
    if (depWarning) {
      dom.deleteDependencyWarning.textContent = `Advertencia: ${depWarning}`;
      dom.deleteDependencyWarning.classList.remove('hidden');
    } else {
      dom.deleteDependencyWarning.classList.add('hidden');
      dom.deleteDependencyWarning.textContent = '';
    }

    openModal(dom.deleteModal);
  }

  async function handleConfirmDelete() {
    if (!state.deleting) return;
    const { entityKey, id } = state.deleting;
    const schema = ENTITY_SCHEMAS[entityKey];

    dom.confirmDeleteBtn.disabled = true;
    try {
      const res = await Api.remove(entityKey, id, {
        operation: `Eliminar ${schema.singular} #${id}`
      });
      const httpLabel = formatHttpLabel(res.status, res.statusText);
      closeModal(dom.deleteModal);
      setProtocolFeedback({
        status: res.status,
        statusText: res.statusText,
        method: res.method,
        endpoint: res.endpoint,
        message: `${schema.singular} #${id} eliminado correctamente del servidor.`
      });
      showToast(`${httpLabel} — ${schema.singular} eliminado correctamente`);
      await syncData({ silent: true, updateProtocol: false, skipSuccessLog: true });
    } catch (error) {
      if (error instanceof Api.HttpError) {
        const httpLabel = formatHttpLabel(error.status, error.statusText);
        setProtocolFeedback({
          status: error.status,
          statusText: error.statusText,
          method: error.method,
          endpoint: error.endpoint,
          message: `No se pudo eliminar (${httpLabel}): ${error.message}`
        });
        if (error.status === 404) {
          closeModal(dom.deleteModal);
          showFriendlyAlert({
            variant: 'warning',
            icon: '404',
            status: error.status,
            statusText: error.statusText,
            title: 'Recurso no encontrado al eliminar',
            message: `El registro #${id} no se encontró en el servidor, pero la aplicación continúa funcionando normalmente.`,
            meta: `${error.method} ${error.endpoint}`
          });
        }
        showToast(`${httpLabel} — No se pudo eliminar: ${error.message}`, error.status === 404 ? 'warning' : 'error');
      } else {
        showToast(`No se pudo eliminar: ${error.message}`, 'error');
      }
    } finally {
      dom.confirmDeleteBtn.disabled = false;
    }
  }

  async function consultResourceById(resource, rawId, isSimulation = false) {
    const id = String(rawId || '').trim();
    if (!id) {
      showToast('Ingresa un ID para consultar', 'warning');
      return;
    }

    const schema = ENTITY_SCHEMAS[resource] || ENTITY_SCHEMAS.calificaciones;

    try {
      const res = await Api.getById(schema.key, id, {
        operation: isSimulation ? `Simulación controlada 404 (${schema.singular})` : `Consultar ${schema.singular} #${id}`
      });
      state.connected = true;
      updateConnectionUI();
      const httpLabel = formatHttpLabel(res.status, res.statusText);
      const recordTitle = schema.getRecordTitle
        ? schema.getRecordTitle(res.data, state.db)
        : `${schema.singular} #${id}`;

      setProtocolFeedback({
        status: res.status,
        statusText: res.statusText,
        method: res.method,
        endpoint: res.endpoint,
        message: `Consulta por ID exitosa: ${recordTitle}.`
      });

      showFriendlyAlert({
        variant: 'success',
        icon: '✓',
        status: res.status,
        statusText: res.statusText,
        title: `${schema.singular} encontrado (${httpLabel})`,
        message: `Se consultó correctamente el registro "${recordTitle}".`,
        meta: `${res.method} ${res.endpoint}`
      });

      showToast(`${httpLabel} — ${schema.singular} #${id} consultado`);
    } catch (error) {
      if (error instanceof Api.HttpError) {
        state.connected = true;
        updateConnectionUI();
        const httpLabel = formatHttpLabel(error.status, error.statusText);

        if (error.status === 404) {
          const prefix = isSimulation ? 'Prueba controlada 404 completada: ' : '';
          setProtocolFeedback({
            status: error.status,
            statusText: error.statusText,
            method: error.method,
            endpoint: error.endpoint,
            message: `${prefix}El recurso con ID "${id}" no existe en ${schema.title.toLowerCase()}.`
          });

          showFriendlyAlert({
            variant: 'warning',
            icon: '404',
            status: error.status,
            statusText: error.statusText,
            title: 'Recurso no encontrado (404 Not Found)',
            message: `No se encontró ningún registro con el ID "${id}" en ${schema.title}. La excepción HTTP 404 fue capturada de forma segura y puedes seguir usando el CRUD sin bloqueos.`,
            meta: `${error.method} ${error.endpoint}`
          });

          showToast(`${httpLabel} — Recurso "${id}" no encontrado`, 'warning');
        } else {
          setProtocolFeedback({
            status: error.status,
            statusText: error.statusText,
            method: error.method,
            endpoint: error.endpoint,
            message: `Respuesta de error del servidor (${httpLabel}): ${error.message}`
          });
          showFriendlyAlert({
            variant: 'error',
            icon: '!',
            status: error.status,
            statusText: error.statusText,
            title: `Error del servidor (${httpLabel})`,
            message: error.message,
            meta: `${error.method} ${error.endpoint}`
          });
          showToast(`${httpLabel} — ${error.message}`, 'error');
        }
      } else {
        state.connected = false;
        updateConnectionUI();
        setProtocolFeedback({
          status: 0,
          statusText: 'Sin conexión',
          method: 'GET',
          endpoint: `/${schema.key}/${encodeURIComponent(id)}`,
          message: `Error de red al consultar ID "${id}": ${error.message}`
        });
        showToast(`Error de conexión: ${error.message}`, 'error');
      }
    }
  }

  async function simulateNotFoundError() {
    const targetEntity = state.view === 'dashboard' || state.view === 'logs' ? 'calificaciones' : state.view;
    const existingIds = new Set((state.db[targetEntity] || []).map((item) => String(item.id)));
    const nonexistentId = existingIds.has('999999') ? 'id-inexistente-404' : '999999';

    if (dom.consultIdInput) {
      dom.consultIdInput.value = nonexistentId;
    }

    await consultResourceById(targetEntity, nonexistentId, true);
  }

  // Configuración API
  function openApiModal() {
    dom.apiUrlInput.value = Api.getApiUrl();
    openModal(dom.apiModal);
  }

  async function handleApiSubmit(e) {
    e.preventDefault();
    const newUrl = dom.apiUrlInput.value.trim();
    if (!newUrl) return;
    Api.setApiUrl(newUrl);
    closeModal(dom.apiModal);
    await syncData(false);
  }

  async function handleResetApiUrl() {
    const defaultUrl = Api.resetApiUrl();
    dom.apiUrlInput.value = defaultUrl;
    closeModal(dom.apiModal);
    await syncData(false);
  }

  function bindEvents() {
    // Navegación
    dom.sidebarNav.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    // Menú móvil
    dom.menuToggleBtn.addEventListener('click', () => toggleSidebar());
    dom.sidebarBackdrop.addEventListener('click', () => toggleSidebar(false));

    // Topbar actions
    dom.createBtn.addEventListener('click', () => {
      if (state.view !== 'dashboard' && state.view !== 'logs') {
        openCrudModal(state.view, null);
      }
    });
    dom.refreshBtn.addEventListener('click', () => syncData(false));
    dom.retryConnectionBtn.addEventListener('click', () => syncData(false));

    // Modales cierre
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modal = document.getElementById(btn.dataset.close);
        if (modal) closeModal(modal);
      });
    });

    [dom.crudModal, dom.deleteModal, dom.apiModal].forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal(overlay);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        [dom.crudModal, dom.deleteModal, dom.apiModal].forEach(closeModal);
      }
    });

    // Formularios
    dom.crudForm.addEventListener('submit', handleCrudSubmit);
    dom.confirmDeleteBtn.addEventListener('click', handleConfirmDelete);
    dom.apiConfigBtn.addEventListener('click', openApiModal);
    dom.apiForm.addEventListener('submit', handleApiSubmit);
    dom.resetApiUrlBtn.addEventListener('click', handleResetApiUrl);

    // Protocolo HTTP y prueba controlada 404
    dom.consultIdForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const targetEntity = state.view === 'dashboard' || state.view === 'logs' ? 'calificaciones' : state.view;
      consultResourceById(targetEntity, dom.consultIdInput.value, false);
    });
    dom.simulate404Btn.addEventListener('click', simulateNotFoundError);
    if (dom.openLogsBtn) {
      dom.openLogsBtn.addEventListener('click', () => setView('logs'));
    }
    dom.closeFriendlyAlertBtn.addEventListener('click', hideFriendlyAlert);
  }

  // Inicialización
  if (Logger) {
    Logger.installGlobalHandlers();
    Logger.subscribe(() => {
      updateLogCounters();
      if (state.view === 'logs') {
        renderLogsView();
      }
    });
  }
  bindEvents();
  updateConnectionUI();
  updateLogCounters();
  setView('dashboard');
  syncData({ silent: true, updateProtocol: true });
})();
