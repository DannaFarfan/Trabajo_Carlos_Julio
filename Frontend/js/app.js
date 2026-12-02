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

  const state = {
    view: 'dashboard',
    connected: false,
    loading: false,
    search: '',
    statusFilter: 'all',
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

    toastContainer: document.getElementById('toastContainer')
  };

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'error' ? 'error' : ''}`;
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3400);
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
  }

  function setView(viewKey) {
    state.view = viewKey;
    state.search = '';
    state.statusFilter = 'all';

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewKey);
    });

    if (viewKey === 'dashboard') {
      dom.viewTitle.textContent = 'Resumen General';
      dom.viewDescription.textContent = 'Vista consolidada de los datos académicos en message.json';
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

  async function syncData(silent = false) {
    state.loading = true;
    try {
      const data = await Api.loadAll(ENTITY_KEYS);
      state.db = data;
      state.connected = true;
      updateCounts();
      updateConnectionUI();
      render();
      if (!silent) {
        showToast('Datos actualizados correctamente');
      }
    } catch (error) {
      state.connected = false;
      updateConnectionUI();
      render();
      if (!silent) {
        showToast(`Error de conexión: ${error.message}`, 'error');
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
            <span class="stat-pill">Prom: ${promedioNotas}</span>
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
                        return `
                          <li class="mini-list-item">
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
                    (item) => `
                    <tr>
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
                  `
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
          </div>
          <span class="results-count">${filteredItems.length} de ${state.db[entityKey].length} registros</span>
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

  function render() {
    if (state.view === 'dashboard') {
      renderDashboard();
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
      return;
    }

    dom.crudSubmitBtn.disabled = true;
    try {
      if (id) {
        await Api.update(entityKey, id, payload);
        showToast(`${schema.singular} actualizado correctamente`);
      } else {
        await Api.create(entityKey, payload);
        showToast(`${schema.singular} creado correctamente`);
      }
      closeModal(dom.crudModal);
      await syncData(true);
    } catch (error) {
      dom.formError.textContent = `No se pudo guardar: ${error.message}`;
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
      await Api.remove(entityKey, id);
      closeModal(dom.deleteModal);
      showToast(`${schema.singular} eliminado correctamente`);
      await syncData(true);
    } catch (error) {
      showToast(`No se pudo eliminar: ${error.message}`, 'error');
    } finally {
      dom.confirmDeleteBtn.disabled = false;
    }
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
      if (state.view !== 'dashboard') {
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
  }

  // Inicialización
  bindEvents();
  updateConnectionUI();
  setView('dashboard');
  syncData(true);
})();
