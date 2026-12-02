(function (global) {
  'use strict';

  function findById(list, id) {
    if (!Array.isArray(list) || id === undefined || id === null || id === '') return null;
    return list.find((item) => String(item.id) === String(id)) || null;
  }

  function formatAprendizLabel(aprendiz) {
    if (!aprendiz) return null;
    return `${aprendiz.nombres} ${aprendiz.apellidos}`.trim();
  }

  function formatInstructorLabel(instructor) {
    if (!instructor) return null;
    return `${instructor.nombres} ${instructor.apellidos}`.trim();
  }

  function formatMatriculaLabel(matricula, db) {
    if (!matricula) return null;
    const aprendiz = findById(db.aprendices, matricula.aprendizId);
    const curso = findById(db.cursos, matricula.cursoId);
    const nombreAprendiz = aprendiz ? formatAprendizLabel(aprendiz) : `Aprendiz #${matricula.aprendizId}`;
    const nombreCurso = curso ? curso.nombre : `Curso #${matricula.cursoId}`;
    return `#${matricula.id} · ${nombreAprendiz} — ${nombreCurso}`;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderBooleanBadge(val) {
    return val
      ? '<span class="badge badge-success">Activo</span>'
      : '<span class="badge badge-danger">Inactivo</span>';
  }

  function renderStatusBadge(val) {
    const normalized = String(val || '').toLowerCase();
    if (['activo', 'disponible', 'matriculado'].includes(normalized)) {
      return `<span class="badge badge-success">${escapeHtml(val)}</span>`;
    }
    if (['inactivo', 'retirado'].includes(normalized)) {
      return `<span class="badge badge-danger">${escapeHtml(val)}</span>`;
    }
    if (['en curso', 'finalizado'].includes(normalized)) {
      return `<span class="badge badge-info">${escapeHtml(val)}</span>`;
    }
    return `<span class="badge badge-neutral">${escapeHtml(val)}</span>`;
  }

  function renderNotaBadge(nota) {
    const num = Number(nota);
    if (Number.isNaN(num)) return escapeHtml(nota);
    const formatted = num.toFixed(1);
    if (num >= 4.0) return `<span class="badge badge-success">${formatted}</span>`;
    if (num >= 3.0) return `<span class="badge badge-warning">${formatted}</span>`;
    return `<span class="badge badge-danger badge-low-grade" title="Nota inferior a 3.0">⚠ ${formatted} · Bajo 3.0</span>`;
  }

  const ENTITY_SCHEMAS = {
    programas: {
      key: 'programas',
      title: 'Programas de Formación',
      singular: 'Programa',
      description: 'Administra los programas académicos, códigos, niveles y duración en meses.',
      statusField: 'estado',
      statusType: 'boolean',
      getRecordTitle: (item) => `${item.nombre} (${item.codigo})`,
      columns: [
        { key: 'id', label: 'ID', render: (item) => `<span class="cell-id">#${escapeHtml(item.id)}</span>` },
        { key: 'codigo', label: 'Código', render: (item) => `<span class="badge badge-info">${escapeHtml(item.codigo)}</span>` },
        { key: 'nombre', label: 'Nombre', render: (item) => `<span class="cell-strong">${escapeHtml(item.nombre)}</span>` },
        { key: 'nivel', label: 'Nivel' },
        { key: 'duracion', label: 'Duración', render: (item) => `${escapeHtml(item.duracion)} meses` },
        { key: 'estado', label: 'Estado', render: (item) => renderBooleanBadge(item.estado) }
      ],
      fields: [
        { name: 'nombre', label: 'Nombre del programa', type: 'text', required: true, fullWidth: true, placeholder: 'Ej. Análisis y Desarrollo de Software' },
        { name: 'codigo', label: 'Código', type: 'text', required: true, placeholder: 'Ej. ADSO' },
        {
          name: 'nivel',
          label: 'Nivel de formación',
          type: 'select',
          required: true,
          options: ['Tecnólogo', 'Técnico', 'Operario', 'Auxiliar', 'Especialización Tecnológica']
        },
        { name: 'duracion', label: 'Duración (meses)', type: 'number', required: true, min: 1, max: 120, step: 1, placeholder: '24' },
        { name: 'estado', label: 'Estado', type: 'boolean', required: true, defaultValue: true }
      ]
    },

    aprendices: {
      key: 'aprendices',
      title: 'Aprendices',
      singular: 'Aprendiz',
      description: 'Gestiona los datos personales, contacto y estado de los aprendices.',
      statusField: 'estado',
      statusType: 'string',
      statusOptions: ['Activo', 'Inactivo'],
      getRecordTitle: (item) => `${item.nombres} ${item.apellidos}`,
      columns: [
        { key: 'id', label: 'ID', render: (item) => `<span class="cell-id">#${escapeHtml(item.id)}</span>` },
        { key: 'documento', label: 'Documento' },
        {
          key: 'nombreCompleto',
          label: 'Aprendiz',
          render: (item) => `
            <div class="cell-strong">${escapeHtml(item.nombres)} ${escapeHtml(item.apellidos)}</div>
            <div class="cell-muted">${escapeHtml(item.correo)}</div>
          `
        },
        { key: 'telefono', label: 'Teléfono' },
        { key: 'ciudad', label: 'Ciudad' },
        { key: 'fechaNacimiento', label: 'Nacimiento' },
        { key: 'estado', label: 'Estado', render: (item) => renderStatusBadge(item.estado) }
      ],
      fields: [
        { name: 'documento', label: 'Documento', type: 'text', required: true, placeholder: '1001234567' },
        { name: 'ciudad', label: 'Ciudad', type: 'text', required: true, placeholder: 'Neiva' },
        { name: 'nombres', label: 'Nombres', type: 'text', required: true, placeholder: 'Juan David' },
        { name: 'apellidos', label: 'Apellidos', type: 'text', required: true, placeholder: 'Pérez López' },
        { name: 'correo', label: 'Correo electrónico', type: 'email', required: true, placeholder: 'correo@example.com' },
        { name: 'telefono', label: 'Teléfono', type: 'tel', required: true, placeholder: '3001234567' },
        { name: 'fechaNacimiento', label: 'Fecha de nacimiento', type: 'date', required: true },
        { name: 'estado', label: 'Estado', type: 'select', required: true, options: ['Activo', 'Inactivo'], defaultValue: 'Activo' }
      ],
      getDependencies: (id, db) => {
        const count = db.matriculas.filter((m) => String(m.aprendizId) === String(id)).length;
        return count > 0 ? `Este aprendiz tiene ${count} matrícula(s) registrada(s).` : null;
      }
    },

    instructores: {
      key: 'instructores',
      title: 'Instructores',
      singular: 'Instructor',
      description: 'Administra la planta de instructores y sus especialidades.',
      statusField: 'estado',
      statusType: 'boolean',
      getRecordTitle: (item) => `${item.nombres} ${item.apellidos}`,
      columns: [
        { key: 'id', label: 'ID', render: (item) => `<span class="cell-id">#${escapeHtml(item.id)}</span>` },
        { key: 'documento', label: 'Documento' },
        {
          key: 'nombreCompleto',
          label: 'Instructor',
          render: (item) => `
            <div class="cell-strong">${escapeHtml(item.nombres)} ${escapeHtml(item.apellidos)}</div>
            <div class="cell-muted">${escapeHtml(item.correo)}</div>
          `
        },
        { key: 'especialidad', label: 'Especialidad' },
        { key: 'estado', label: 'Estado', render: (item) => renderBooleanBadge(item.estado) }
      ],
      fields: [
        { name: 'documento', label: 'Documento', type: 'text', required: true, placeholder: '12345678' },
        { name: 'especialidad', label: 'Especialidad', type: 'text', required: true, placeholder: 'Desarrollo de Software' },
        { name: 'nombres', label: 'Nombres', type: 'text', required: true, placeholder: 'Carlos' },
        { name: 'apellidos', label: 'Apellidos', type: 'text', required: true, placeholder: 'Ramírez' },
        { name: 'correo', label: 'Correo electrónico', type: 'email', required: true, placeholder: 'instructor@example.com' },
        { name: 'estado', label: 'Estado', type: 'boolean', required: true, defaultValue: true }
      ],
      getDependencies: (id, db) => {
        const count = db.cursos.filter((c) => String(c.instructorId) === String(id)).length;
        return count > 0 ? `Este instructor está asignado a ${count} curso(s).` : null;
      }
    },

    cursos: {
      key: 'cursos',
      title: 'Cursos',
      singular: 'Curso',
      description: 'Gestiona los cursos disponibles, intensidad horaria e instructor asignado.',
      statusField: 'estado',
      statusType: 'string',
      statusOptions: ['Disponible', 'En curso', 'Finalizado', 'Inactivo'],
      getRecordTitle: (item) => item.nombre,
      columns: [
        { key: 'id', label: 'ID', render: (item) => `<span class="cell-id">#${escapeHtml(item.id)}</span>` },
        {
          key: 'nombre',
          label: 'Curso',
          render: (item) => `
            <div class="cell-strong">${escapeHtml(item.nombre)}</div>
            <div class="cell-muted">${escapeHtml(item.descripcion)}</div>
          `
        },
        { key: 'horas', label: 'Horas', render: (item) => `${escapeHtml(item.horas)} h` },
        {
          key: 'instructorId',
          label: 'Instructor',
          render: (item, db) => {
            const inst = findById(db.instructores, item.instructorId);
            return inst
              ? escapeHtml(formatInstructorLabel(inst))
              : `<span class="cell-muted">ID #${escapeHtml(item.instructorId)}</span>`;
          },
          getSearchValue: (item, db) => {
            const inst = findById(db.instructores, item.instructorId);
            return inst ? formatInstructorLabel(inst) : '';
          }
        },
        { key: 'estado', label: 'Estado', render: (item) => renderStatusBadge(item.estado) }
      ],
      fields: [
        { name: 'nombre', label: 'Nombre del curso', type: 'text', required: true, fullWidth: true, placeholder: 'Ej. Desarrollo Web con React' },
        { name: 'descripcion', label: 'Descripción', type: 'textarea', required: true, fullWidth: true, placeholder: 'Breve descripción del curso...' },
        { name: 'horas', label: 'Intensidad (horas)', type: 'number', required: true, min: 1, max: 2000, step: 1, placeholder: '60' },
        {
          name: 'instructorId',
          label: 'Instructor',
          type: 'relation',
          relationEntity: 'instructores',
          valueType: 'autoId',
          required: true,
          getOptionLabel: (inst) => `${inst.nombres} ${inst.apellidos} (${inst.especialidad})`
        },
        { name: 'estado', label: 'Estado', type: 'select', required: true, options: ['Disponible', 'En curso', 'Finalizado', 'Inactivo'], defaultValue: 'Disponible' }
      ],
      getDependencies: (id, db) => {
        const count = db.matriculas.filter((m) => String(m.cursoId) === String(id)).length;
        return count > 0 ? `Este curso tiene ${count} matrícula(s) asociada(s).` : null;
      }
    },

    matriculas: {
      key: 'matriculas',
      title: 'Matrículas',
      singular: 'Matrícula',
      description: 'Inscripciones de aprendices en cursos con fecha y estado.',
      statusField: 'estado',
      statusType: 'string',
      statusOptions: ['Matriculado', 'Finalizado', 'Retirado'],
      getRecordTitle: (item, db) => formatMatriculaLabel(item, db) || `Matrícula #${item.id}`,
      columns: [
        { key: 'id', label: 'ID', render: (item) => `<span class="cell-id">#${escapeHtml(item.id)}</span>` },
        {
          key: 'aprendizId',
          label: 'Aprendiz',
          render: (item, db) => {
            const aprendiz = findById(db.aprendices, item.aprendizId);
            return aprendiz
              ? `<span class="cell-strong">${escapeHtml(formatAprendizLabel(aprendiz))}</span>`
              : `<span class="cell-muted">ID #${escapeHtml(item.aprendizId)}</span>`;
          },
          getSearchValue: (item, db) => {
            const aprendiz = findById(db.aprendices, item.aprendizId);
            return aprendiz ? `${formatAprendizLabel(aprendiz)} ${aprendiz.documento}` : '';
          }
        },
        {
          key: 'cursoId',
          label: 'Curso',
          render: (item, db) => {
            const curso = findById(db.cursos, item.cursoId);
            return curso ? escapeHtml(curso.nombre) : `<span class="cell-muted">ID #${escapeHtml(item.cursoId)}</span>`;
          },
          getSearchValue: (item, db) => {
            const curso = findById(db.cursos, item.cursoId);
            return curso ? curso.nombre : '';
          }
        },
        { key: 'fechaMatricula', label: 'Fecha matrícula' },
        { key: 'estado', label: 'Estado', render: (item) => renderStatusBadge(item.estado) }
      ],
      fields: [
        {
          name: 'aprendizId',
          label: 'Aprendiz',
          type: 'relation',
          relationEntity: 'aprendices',
          valueType: 'autoId',
          required: true,
          fullWidth: true,
          getOptionLabel: (a) => `${a.nombres} ${a.apellidos} — Doc. ${a.documento}`
        },
        {
          name: 'cursoId',
          label: 'Curso',
          type: 'relation',
          relationEntity: 'cursos',
          valueType: 'autoId',
          required: true,
          fullWidth: true,
          getOptionLabel: (c) => `${c.nombre} (${c.horas}h)`
        },
        { name: 'fechaMatricula', label: 'Fecha de matrícula', type: 'date', required: true, defaultToday: true },
        { name: 'estado', label: 'Estado', type: 'select', required: true, options: ['Matriculado', 'Finalizado', 'Retirado'], defaultValue: 'Matriculado' }
      ],
      getDependencies: (id, db) => {
        const count = db.calificaciones.filter((cal) => String(cal.matriculaId) === String(id)).length;
        return count > 0 ? `Esta matrícula tiene ${count} calificación(es) registrada(s).` : null;
      }
    },

    calificaciones: {
      key: 'calificaciones',
      title: 'Calificaciones',
      singular: 'Calificación',
      description: 'Listado de notas (0.0 a 5.0), observaciones y fechas por matrícula. Resalta visualmente notas inferiores a 3.0.',
      statusField: null,
      gradeFilter: true,
      getRowClass: (item) => (Number(item.nota) < 3.0 ? 'row-low-grade' : ''),
      getRecordTitle: (item, db) => {
        const mat = findById(db.matriculas, item.matriculaId);
        return mat ? `Nota ${item.nota} · ${formatMatriculaLabel(mat, db)}` : `Calificación #${item.id}`;
      },
      columns: [
        { key: 'id', label: 'ID', render: (item) => `<span class="cell-id">#${escapeHtml(item.id)}</span>` },
        {
          key: 'matriculaId',
          label: 'Aprendiz / Curso',
          render: (item, db) => {
            const mat = findById(db.matriculas, item.matriculaId);
            if (!mat) return `<span class="cell-muted">Matrícula #${escapeHtml(item.matriculaId)}</span>`;
            const aprendiz = findById(db.aprendices, mat.aprendizId);
            const curso = findById(db.cursos, mat.cursoId);
            return `
              <div class="cell-strong">${escapeHtml(aprendiz ? formatAprendizLabel(aprendiz) : `Aprendiz #${mat.aprendizId}`)}</div>
              <div class="cell-muted">${escapeHtml(curso ? curso.nombre : `Curso #${mat.cursoId}`)} (Matrícula #${escapeHtml(mat.id)})</div>
            `;
          },
          getSearchValue: (item, db) => {
            const mat = findById(db.matriculas, item.matriculaId);
            return mat ? formatMatriculaLabel(mat, db) : '';
          }
        },
        { key: 'nota', label: 'Nota', render: (item) => renderNotaBadge(item.nota) },
        {
          key: 'observacion',
          label: 'Observación',
          render: (item) => {
            const isLow = Number(item.nota) < 3.0;
            if (!isLow) return escapeHtml(item.observacion);
            return `
              <div class="obs-low-grade">
                <span class="obs-alert-label">Nota &lt; 3.0</span>
                <span>${escapeHtml(item.observacion)}</span>
              </div>
            `;
          }
        },
        { key: 'fecha', label: 'Fecha' }
      ],
      fields: [
        {
          name: 'matriculaId',
          label: 'Matrícula',
          type: 'relation',
          relationEntity: 'matriculas',
          valueType: 'autoId',
          required: true,
          fullWidth: true,
          getOptionLabel: (m, db) => formatMatriculaLabel(m, db)
        },
        { name: 'nota', label: 'Nota (0.0 - 5.0)', type: 'number', required: true, min: 0, max: 5, step: 0.1, placeholder: '4.5' },
        { name: 'fecha', label: 'Fecha', type: 'date', required: true, defaultToday: true },
        { name: 'observacion', label: 'Observación', type: 'textarea', required: true, fullWidth: true, placeholder: 'Ej. Excelente desempeño' }
      ]
    }
  };

  global.AppSchemas = {
    ENTITY_SCHEMAS,
    ENTITY_KEYS: Object.keys(ENTITY_SCHEMAS),
    findById,
    formatAprendizLabel,
    formatInstructorLabel,
    formatMatriculaLabel,
    escapeHtml,
    renderBooleanBadge,
    renderStatusBadge,
    renderNotaBadge
  };
})(window);
