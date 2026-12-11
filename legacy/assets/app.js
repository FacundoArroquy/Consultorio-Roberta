const pages = [
  ['inicio', 'Inicio', 'index.html'],
  ['calendario', 'Calendario mensual', 'calendario.html'],
  ['ficha', 'Ficha paciente', 'ficha.html'],
  ['evolucion', 'Evolución', 'evolucion.html'],
  ['carnet', 'Carnet', 'carnet.html'],
  ['intercambios', 'Intercambios + plan', 'intercambios.html'],
  ['estudios', 'Estudios', 'estudios.html'],
  ['antropometria', 'Antropometría', 'antropometria.html'],
  ['planes', 'Planes base', 'planes.html'],
  ['menus', 'Menús', 'menus.html'],
  ['recetas', 'Recetas', 'recetas.html'],
  ['biblioteca', 'Biblioteca', 'biblioteca.html'],
];

const PATIENTS_KEY = 'consultorioPacientes';
const ACTIVE_KEY = 'consultorioPacienteActivo';
const EVENTS_KEY = 'consultorioEventos';
const SUPABASE_URL = (window.CONSULTORIO_SUPABASE_URL || '').replace(/\/rest\/v1\/?$/, '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = window.CONSULTORIO_SUPABASE_ANON_KEY || '';
const SUPABASE_REST_URL = SUPABASE_URL ? `${SUPABASE_URL}/rest/v1` : '';
const baseFields = ['f_nombre', 'f_apellido', 'f_fnac', 'f_telefono', 'f_sexo'];
const consultaFields = ['f_fecha_consulta', 'f_talla_hab', 'f_peso_hab', 'f_grasa', 'f_musculo', 'f_visceral', 'f_cintura', 'f_adherencia', 'f_motivo', 'f_antecedentes', 'f_medicacion', 'f_labs', 'f_sintomas', 'f_actividad', 'f_hambre', 'f_objetivo', 'f_observaciones'];

let patients = JSON.parse(localStorage.getItem(PATIENTS_KEY) || '[]');
let events = JSON.parse(localStorage.getItem(EVENTS_KEY) || '[]');
let activeId = localStorage.getItem(ACTIVE_KEY) || '';
let activeConsultaId = '';

function supabaseEnabled() {
  return Boolean(SUPABASE_REST_URL && SUPABASE_ANON_KEY);
}

async function supabaseFetch(path, options = {}) {
  const response = await fetch(`${SUPABASE_REST_URL}/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!response.ok) throw new Error(await response.text());
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

function dbPatientRow(patient) {
  return {
    id: patient.id,
    name: patientName(patient) || patient.nombre || 'Paciente sin nombre',
    ficha_base: patient.fichaBase || {},
    ficha: patient.ficha || {},
    plan: patient.plan || {},
  };
}

function dbConsultationRow(patientId, consulta = {}) {
  return {
    id: consulta.id,
    patient_id: patientId,
    consultation_date: consulta.f_fecha_consulta || null,
    data: consulta,
  };
}

function dbEvolutionRow(patientId, row = {}, index = 0) {
  const id = row.id || `${patientId}-evol-${index}-${Date.now()}`;
  return {
    id,
    patient_id: patientId,
    row_order: index,
    data: { ...row, id },
  };
}

function dbEventRow(event = {}) {
  return {
    id: event.id,
    patient_id: event.patientId || null,
    title: event.title || 'Evento',
    link: event.link || null,
    start_at: event.start || null,
    end_at: event.end || null,
    duration_minutes: event.duration ? Number(event.duration) : null,
    description: event.description || null,
  };
}

function eventFromDb(row = {}) {
  return {
    id: row.id,
    patientId: row.patient_id || '',
    title: row.title || '',
    link: row.link || '',
    start: row.start_at || '',
    end: row.end_at || '',
    duration: row.duration_minutes || '',
    description: row.description || '',
    createdAt: row.created_at || '',
  };
}

async function loadRemoteData() {
  if (!supabaseEnabled()) return;
  const [patientRows, consultationRows, evolutionRows, eventRows] = await Promise.all([
    supabaseFetch('patients?select=*&order=name.asc'),
    supabaseFetch('consultations?select=*&order=consultation_date.asc'),
    supabaseFetch('evolution_rows?select=*&order=row_order.asc'),
    supabaseFetch('events?select=*&order=start_at.asc'),
  ]);

  patients = (patientRows || []).map(row => {
    const consultas = (consultationRows || [])
      .filter(consulta => consulta.patient_id === row.id)
      .map(consulta => ({ ...(consulta.data || {}), id: consulta.id }));
    const evolRows = (evolutionRows || [])
      .filter(evol => evol.patient_id === row.id)
      .map(evol => ({ ...(evol.data || {}), id: evol.id }));
    return migratePatient({
      id: row.id,
      nombre: row.name,
      fichaBase: row.ficha_base || {},
      ficha: row.ficha || {},
      consultas,
      evolRows,
      plan: row.plan || {},
    });
  });
  events = (eventRows || []).map(eventFromDb);
  localStorage.setItem(PATIENTS_KEY, JSON.stringify(patients));
  localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
}

async function syncPatientToSupabase(patient) {
  if (!supabaseEnabled() || !patient?.id) return;
  await supabaseFetch('patients?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(dbPatientRow(patient)),
  });

  await supabaseFetch(`consultations?patient_id=eq.${encodeURIComponent(patient.id)}`, { method: 'DELETE' });
  if (patient.consultas?.length) {
    await supabaseFetch('consultations', {
      method: 'POST',
      body: JSON.stringify(patient.consultas.map(consulta => dbConsultationRow(patient.id, consulta))),
    });
  }

  await supabaseFetch(`evolution_rows?patient_id=eq.${encodeURIComponent(patient.id)}`, { method: 'DELETE' });
  const rows = (patient.evolRows || []).filter(row => row.source !== 'consulta');
  if (rows.length) {
    await supabaseFetch('evolution_rows', {
      method: 'POST',
      body: JSON.stringify(rows.map((row, index) => dbEvolutionRow(patient.id, row, index))),
    });
  }
}

async function syncEventsToSupabase() {
  if (!supabaseEnabled()) return;
  await supabaseFetch('events?id=not.is.null', { method: 'DELETE' });
  if (events.length) {
    await supabaseFetch('events', {
      method: 'POST',
      body: JSON.stringify(events.map(dbEventRow)),
    });
  }
}

function queuePatientSync(patient = activePatient()) {
  syncPatientToSupabase(patient).catch(error => console.error('No se pudo sincronizar paciente con Supabase', error));
}

function queueEventsSync() {
  syncEventsToSupabase().catch(error => console.error('No se pudo sincronizar eventos con Supabase', error));
}

function savePatients() {
  localStorage.setItem(PATIENTS_KEY, JSON.stringify(patients));
  queuePatientSync();
}

function saveEvents() {
  localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
  queueEventsSync();
}

function activePatient() {
  return patients.find(patient => patient.id === activeId);
}

function patientName(patient) {
  if (!patient) return '';
  const base = patient.fichaBase || patient.ficha || {};
  return [base.f_nombre, base.f_apellido].filter(Boolean).join(' ') || patient.nombre || '';
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function layout() {
  const page = document.body.dataset.page || 'inicio';
  const current = pages.find(item => item[0] === page) || pages[0];
  const sidebar = document.querySelector('.sidebar');
  if (!sidebar) return;

  sidebar.innerHTML = `
    <div class="brand">
      <strong>Consultorio<br>Lic. Roberta Dagnino</strong>
      <small>Consultorio 2.0</small>
    </div>
    <nav class="nav">
      ${pages.map(item => `<a class="${item[0] === page ? 'active' : ''}" href="${item[2]}"><span>${item[0] === 'inicio' ? '⌂' : '○'}</span> ${item[1]}</a>`).join('')}
    </nav>
  `;

  const crumb = document.querySelector('.crumb');
  if (crumb) crumb.textContent = current[1];
}

function patientSelector() {
  const select = document.querySelector('#patientFilter');
  if (!select) return;

  select.innerHTML = '<option value="">Sin paciente seleccionado</option>' + patients
    .map(patient => `<option value="${patient.id}">${patientName(patient)}</option>`)
    .join('');
  select.value = activeId;
  select.onchange = () => {
    activeId = select.value;
    if (activeId) localStorage.setItem(ACTIVE_KEY, activeId);
    else localStorage.removeItem(ACTIVE_KEY);
    ficha();
    fillPatient();
    calendar();
    evolution();
    carnet();
  };
}

function seed() {
  if (patients.length) return;
  patients = [{
    id: 'demo-facundo',
    nombre: 'Facundo',
    fichaBase: { f_nombre: 'Facundo', f_apellido: '' },
    consultas: [],
    ficha: { f_nombre: 'Facundo' },
    evolRows: [],
    plan: { fecha: '2026-09-12', excel: 'planes/facundo.xlsx' },
  }];
  savePatients();
}

function migratePatient(patient) {
  if (!patient) return null;
  const oldFicha = patient.ficha || {};

  patient.fichaBase = patient.fichaBase || baseFields.reduce((data, field) => {
    data[field] = oldFicha[field] || '';
    return data;
  }, {});
  if (!patient.fichaBase.f_apellido && oldFicha.f_nombre?.trim().includes(' ')) {
    const parts = oldFicha.f_nombre.trim().split(/\s+/);
    patient.fichaBase.f_nombre = parts.shift() || '';
    patient.fichaBase.f_apellido = parts.join(' ');
  }

  patient.consultas = patient.consultas || [];
  if (!patient.consultas.length && consultaFields.some(field => oldFicha[field])) {
    patient.consultas.push(consultaFields.reduce((data, field) => {
      data[field] = oldFicha[field] || '';
      return data;
    }, { id: Date.now().toString(), f_fecha_consulta: oldFicha.f_fecha_consulta || todayISO() }));
  }

  const latestConsulta = patient.consultas?.[patient.consultas.length - 1] || {};
  patient.ficha = { ...patient.fichaBase, ...latestConsulta };
  return patient;
}

function collectFields(selector) {
  const data = {};
  document.querySelectorAll(selector).forEach(input => {
    data[input.dataset.field] = input.value;
  });
  return data;
}

function applyFields(data = {}) {
  document.querySelectorAll('[data-field]').forEach(input => {
    input.value = data[input.dataset.field] || '';
  });
  updateFichaCalculated();
}

function hasConsultaData(data) {
  return consultaFields.some(field => field !== 'f_fecha_consulta' && (data[field] || '').trim());
}

function sameConsulta(a = {}, b = {}) {
  return consultaFields.every(field => (a[field] || '') === (b[field] || ''));
}

function formatDate(value) {
  if (!value) return 'Sin fecha';
  const [year, month, day] = value.split('-');
  return day && month && year ? `${day}/${month}/${year}` : value;
}

function formatDateTime(value) {
  if (!value) return 'Sin fecha';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  }[char]));
}

function calcAge(value) {
  if (!value) return '—';
  const born = new Date(`${value}T12:00:00`);
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const monthDiff = now.getMonth() - born.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < born.getDate())) age--;
  return `${age} años`;
}

function updateFichaCalculated() {
  const age = document.querySelector('#f_edad');
  const born = document.querySelector('[data-field="f_fnac"]');
  if (age && born) age.textContent = calcAge(born.value);

  const imc = document.querySelector('#f_imc');
  const weight = parseFloat(document.querySelector('[data-field="f_peso_hab"]')?.value || '');
  const height = parseFloat(document.querySelector('[data-field="f_talla_hab"]')?.value || '');
  if (imc) imc.textContent = weight && height ? (weight / (height * height)).toFixed(1) : '—';
}

function loadConsulta(consulta = {}) {
  consultaFields.forEach(field => {
    const input = document.querySelector(`[data-field="${field}"]`);
    if (input) input.value = consulta[field] || '';
  });
  if (!consulta.f_fecha_consulta) {
    const dateInput = document.querySelector('[data-field="f_fecha_consulta"]');
    if (dateInput) dateInput.value = todayISO();
  }
  updateFichaCalculated();
}

function selectedConsulta(patient) {
  if (!patient?.consultas?.length) return null;
  return patient.consultas.find(consulta => consulta.id === activeConsultaId) || patient.consultas[patient.consultas.length - 1];
}

function renderConsultaTabs(patient) {
  const tabs = document.querySelector('#consultaTabs');
  const title = document.querySelector('#consultaTitulo');
  const status = document.querySelector('#consultaEstado');
  if (!tabs) return;

  const consultas = patient?.consultas || [];
  tabs.innerHTML = '';
  if (!consultas.length) {
    if (title) title.textContent = 'Consulta base';
    if (status) status.textContent = 'La primera consulta guardada queda como consulta base del cliente.';
    return;
  }

  consultas.forEach((consulta, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `secondary consult-tab${consulta.id === activeConsultaId ? ' active' : ''}`;
    button.textContent = `${index === 0 ? 'Base' : `Consulta ${index + 1}`} · ${formatDate(consulta.f_fecha_consulta)}`;
    button.onclick = () => {
      activeConsultaId = consulta.id;
      renderConsultaTabs(patient);
      loadConsulta(consulta);
      if (title) title.textContent = index === 0 ? 'Consulta base' : `Consulta ${index + 1}`;
      if (status) status.textContent = index === 0 ? 'Primera consulta del cliente.' : 'Consulta guardada en el historial.';
    };
    tabs.appendChild(button);
  });

  const currentIndex = consultas.findIndex(consulta => consulta.id === activeConsultaId);
  if (title) title.textContent = currentIndex <= 0 ? 'Consulta base' : `Consulta ${currentIndex + 1}`;
  if (status) status.textContent = currentIndex <= 0 ? 'Primera consulta del cliente.' : 'Consulta guardada en el historial.';
}

function renderConsultas(patient) {
  const list = document.querySelector('#consultasHistorial');
  if (!list) return;

  const consultas = patient?.consultas || [];
  if (!consultas.length) {
    list.innerHTML = '<p class="notice">Todavía no hay consultas guardadas para este cliente.</p>';
    return;
  }

  list.innerHTML = consultas
    .slice()
    .reverse()
    .map((consulta, index) => `
      <div class="history-item">
        <div class="history-title">
          <strong>${formatDate(consulta.f_fecha_consulta)}</strong>
          <span>${consultas.length - index === 1 ? 'Consulta base' : `Consulta ${consultas.length - index}`}</span>
        </div>
        <dl>
          <dt>Talla</dt><dd>${consulta.f_talla_hab || '—'}</dd>
          <dt>Peso</dt><dd>${consulta.f_peso_hab || '—'}</dd>
          <dt>Objetivo</dt><dd>${consulta.f_objetivo || '—'}</dd>
          <dt>Motivo</dt><dd>${consulta.f_motivo || '—'}</dd>
          <dt>Antecedentes</dt><dd>${consulta.f_antecedentes || '—'}</dd>
          <dt>Medicación</dt><dd>${consulta.f_medicacion || '—'}</dd>
          <dt>Laboratorios</dt><dd>${consulta.f_labs || '—'}</dd>
        </dl>
      </div>
    `)
    .join('');
}

function loadPlan(patient) {
  const plan = patient?.plan || {};
  document.querySelectorAll('[data-plan-field]').forEach(input => {
    input.value = plan[input.dataset.field] || '';
  });
}

function collectPlanFields() {
  const data = {};
  document.querySelectorAll('[data-plan-field]').forEach(input => {
    data[input.dataset.field] = input.value;
  });
  return data;
}

function ficha() {
  const patient = migratePatient(activePatient());
  if (patient?.consultas?.length && !patient.consultas.some(consulta => consulta.id === activeConsultaId)) {
    activeConsultaId = patient.consultas[patient.consultas.length - 1].id;
  }
  const consulta = selectedConsulta(patient);
  applyFields(patient?.fichaBase || { f_fecha_consulta: todayISO() });
  loadConsulta(consulta || {});
  loadPlan(patient);
  renderConsultaTabs(patient);
  renderConsultas(patient);

  const newButton = document.querySelector('#newFichaPatient');
  if (newButton) {
    newButton.onclick = () => {
      activeId = '';
      activeConsultaId = '';
      localStorage.removeItem(ACTIVE_KEY);
      applyFields({ f_fecha_consulta: todayISO() });
      loadConsulta({});
      loadPlan(null);
      renderConsultaTabs(null);
      renderConsultas(null);
      patientSelector();
      fillPatient();
    };
  }

  const savePlan = document.querySelector('#savePlan');
  if (savePlan) {
    savePlan.onclick = () => {
      if (!activeId) return alert('Selecciona un paciente primero.');
      const patient = activePatient();
      if (!patient) return;
      const planData = collectPlanFields();
      patient.plan = { ...patient.plan, ...planData };
      savePatients();
      alert('Plan de alimentacion guardado.');
    };
  }

  const newConsulta = document.querySelector('#newConsulta');
  if (newConsulta) {
    newConsulta.onclick = () => {
      activeConsultaId = '';
      const latest = patient?.consultas?.[patient.consultas.length - 1] || {};
      loadConsulta({
        f_fecha_consulta: todayISO(),
        f_talla_hab: latest.f_talla_hab || '',
        f_motivo: latest.f_motivo || '',
        f_antecedentes: latest.f_antecedentes || '',
        f_medicacion: latest.f_medicacion || '',
        f_actividad: latest.f_actividad || '',
        f_objetivo: latest.f_objetivo || '',
      });
      const title = document.querySelector('#consultaTitulo');
      const status = document.querySelector('#consultaEstado');
      if (title) title.textContent = patient?.consultas?.length ? `Consulta ${patient.consultas.length + 1}` : 'Consulta base';
      if (status) status.textContent = 'Completá los datos y guardá para sumarla al historial.';
      renderConsultaTabs(patient);
    };
  }

  const save = document.querySelector('#saveFicha');
  if (!save) return;
  const saveCurrent = () => {
    const base = collectFields('[data-base-field]');
    const consulta = collectFields('[data-consulta-field]');
    consulta.f_fecha_consulta = consulta.f_fecha_consulta || todayISO();

    const name = [base.f_nombre, base.f_apellido].filter(Boolean).join(' ').trim();
    if (!name) return alert('Completá el nombre del paciente.');
    if (!activeId) activeId = Date.now().toString();

    const old = migratePatient(activePatient()) || {};
    const consultas = [...(old.consultas || [])];
    const editIndex = consultas.findIndex(item => item.id === activeConsultaId);
    if (editIndex >= 0) {
      consultas[editIndex] = { ...consultas[editIndex], ...consulta, updatedAt: new Date().toISOString() };
    } else if (hasConsultaData(consulta)) {
      activeConsultaId = Date.now().toString();
      consultas.push({ ...consulta, id: activeConsultaId, createdAt: new Date().toISOString() });
    }

    const fichaActual = { ...base, ...(consultas[consultas.length - 1] || consulta) };
    const item = {
      ...old,
      id: activeId,
      nombre: name,
      fichaBase: base,
      consultas,
      ficha: fichaActual,
      evolRows: old.evolRows || [],
      plan: old.plan || {},
    };
    const index = patients.findIndex(patient => patient.id === activeId);
    if (index < 0) patients.push(item);
    else patients[index] = item;

    localStorage.setItem(ACTIVE_KEY, activeId);
    savePatients();
    patientSelector();
    fillPatient();
    renderConsultas(item);
    renderConsultaTabs(item);
    alert('Ficha guardada sin borrar el historial.');
  };
  save.onclick = saveCurrent;

  const saveBase = document.querySelector('#saveFichaBase');
  if (saveBase) saveBase.onclick = saveCurrent;

  document.querySelectorAll('[data-field="f_fnac"],[data-field="f_peso_hab"],[data-field="f_talla_hab"]').forEach(input => {
    input.oninput = updateFichaCalculated;
  });
}

function fillPatient() {
  const patient = activePatient();
  document.querySelectorAll('[data-patient-name]').forEach(element => {
    element.textContent = patientName(patient) || '—';
  });
}

function calendar() {
  const element = document.querySelector('#calendar');
  if (element) {
    const eventsByDay = events.reduce((grouped, event) => {
      if (!event.start) return grouped;
      const date = new Date(event.start);
      if (Number.isNaN(date.getTime())) return grouped;
      const day = date.getDate();
      grouped[day] = grouped[day] || [];
      grouped[day].push(event);
      return grouped;
    }, {});

    element.innerHTML = Array.from({ length: 30 }, (_, index) => {
      const day = index + 1;
      const dayEvents = (eventsByDay[day] || []).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
      const eventMarkup = dayEvents.map(event => {
        const patient = patients.find(item => item.id === event.patientId);
        const start = new Date(event.start);
        const time = Number.isNaN(start.getTime()) ? '' : start.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
        return `
          <span class="day-event" data-event-id="${event.id}">
            <b>${escapeHtml(time)}</b>
            <span>${escapeHtml(event.title)}</span>
            <small>${escapeHtml(patient ? patientName(patient) : 'Sin paciente')}</small>
          </span>
        `;
      }).join('');
      return `
        <button class="day${dayEvents.length ? ' has-events' : ''}" type="button">
          <strong>${day}</strong>
          <small>${dayEvents.length ? `${dayEvents.length} evento${dayEvents.length > 1 ? 's' : ''}` : 'Disponible'}</small>
          <span class="day-events">${eventMarkup}</span>
        </button>
      `;
    }).join('');

    element.querySelectorAll('.day-event[data-event-id]').forEach(item => {
      item.onclick = clickEvent => {
        clickEvent.stopPropagation();
        openEventModal(item.dataset.eventId);
      };
    });
  }

  const patientSelect = document.querySelector('#eventPatient');
  if (patientSelect) {
    patientSelect.innerHTML = '<option value="">Sin paciente</option>' + patients
      .map(patient => `<option value="${patient.id}">${patientName(patient)}</option>`)
      .join('');
    patientSelect.value = activeId;
  }

  const clearButton = document.querySelector('#clearEvent');
  if (clearButton) clearButton.onclick = clearEventForm;

  const saveButton = document.querySelector('#saveEvent');
  if (saveButton) saveButton.onclick = saveCalendarEvent;

  const closeModal = document.querySelector('#closeEventModal');
  if (closeModal) closeModal.onclick = closeEventModal;
  const modal = document.querySelector('#eventModal');
  if (modal) {
    modal.onclick = event => {
      if (event.target === modal) closeEventModal();
    };
  }

  const startInput = document.querySelector('#eventStart');
  const durationInput = document.querySelector('#eventDuration');
  if (startInput) startInput.oninput = updateEventEndPreview;
  if (durationInput) durationInput.oninput = updateEventEndPreview;
  updateEventEndPreview();

  renderEvents();
}

function openEventModal(eventId) {
  const event = events.find(item => item.id === eventId);
  const modal = document.querySelector('#eventModal');
  if (!event || !modal) return;

  const patient = patients.find(item => item.id === event.patientId);
  document.querySelector('#eventModalTitle').textContent = event.title || 'Evento';
  document.querySelector('#eventModalPatient').textContent = patient ? patientName(patient) : 'Sin paciente asignado';
  document.querySelector('#eventModalStart').textContent = formatDateTime(event.start);
  document.querySelector('#eventModalEnd').textContent = formatDateTime(event.end);
  document.querySelector('#eventModalDuration').textContent = event.duration ? `${event.duration} min` : '—';
  document.querySelector('#eventModalDescription').textContent = event.description || '—';

  const actions = document.querySelector('#eventModalActions');
  actions.innerHTML = event.link
    ? `<a class="button-link" href="${escapeHtml(event.link)}" target="_blank" rel="noopener">Abrir link</a>`
    : '<span class="notice">Este evento no tiene link.</span>';

  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
}

function closeEventModal() {
  const modal = document.querySelector('#eventModal');
  if (!modal) return;
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
}

function clearEventForm() {
  ['eventTitle', 'eventPatient', 'eventLink', 'eventStart', 'eventDuration', 'eventDescription'].forEach(id => {
    const input = document.querySelector(`#${id}`);
    if (input) input.value = id === 'eventPatient' ? activeId : id === 'eventDuration' ? '60' : '';
  });
  updateEventEndPreview();
}

function calculateEventEnd(start, duration) {
  const startDate = new Date(start);
  const minutes = Number(duration);
  if (!start || Number.isNaN(startDate.getTime()) || !minutes || minutes <= 0) return '';
  const end = new Date(startDate.getTime() + minutes * 60000);
  const pad = value => String(value).padStart(2, '0');
  return `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}T${pad(end.getHours())}:${pad(end.getMinutes())}`;
}

function updateEventEndPreview() {
  const preview = document.querySelector('#eventEndPreview');
  if (!preview) return;
  const start = document.querySelector('#eventStart')?.value || '';
  const duration = document.querySelector('#eventDuration')?.value || '';
  const end = calculateEventEnd(start, duration);
  preview.textContent = end ? formatDateTime(end) : '—';
}

function saveCalendarEvent() {
  const title = document.querySelector('#eventTitle')?.value.trim() || '';
  const patientId = document.querySelector('#eventPatient')?.value || '';
  const link = document.querySelector('#eventLink')?.value.trim() || '';
  const start = document.querySelector('#eventStart')?.value || '';
  const duration = document.querySelector('#eventDuration')?.value || '60';
  const end = calculateEventEnd(start, duration);
  const description = document.querySelector('#eventDescription')?.value.trim() || '';

  if (!title) return alert('Completá el título del evento.');
  if (!start) return alert('Completá la fecha de inicio.');
  if (!end) return alert('Completá una duración válida.');

  events.push({
    id: Date.now().toString(),
    title,
    patientId,
    link,
    start,
    end,
    duration,
    description,
    createdAt: new Date().toISOString(),
  });
  saveEvents();
  clearEventForm();
  calendar();
  alert('Evento guardado.');
}

function renderEvents() {
  const list = document.querySelector('#eventsList');
  if (!list) return;

  if (!events.length) {
    list.innerHTML = '<p class="notice">Todavía no hay eventos cargados.</p>';
    return;
  }

  list.innerHTML = events
    .slice()
    .sort((a, b) => (a.start || '').localeCompare(b.start || ''))
    .map(event => {
      const patient = patients.find(item => item.id === event.patientId);
      return `
        <div class="event-item">
          <div>
            <strong>${escapeHtml(event.title)}</strong>
            <div class="notice">${formatDateTime(event.start)}${event.end ? ` a ${formatDateTime(event.end)}` : ''}</div>
            <div class="notice">${escapeHtml(patient ? patientName(patient) : 'Sin paciente asignado')}</div>
            ${event.description ? `<p>${escapeHtml(event.description)}</p>` : ''}
          </div>
          <div class="event-actions">
            ${event.link ? `<a href="${escapeHtml(event.link)}" target="_blank" rel="noopener">Abrir link</a>` : ''}
            <button type="button" class="secondary" data-event-delete="${event.id}">Eliminar</button>
          </div>
        </div>
      `;
    })
    .join('');

  list.querySelectorAll('[data-event-delete]').forEach(button => {
    button.onclick = () => {
      events = events.filter(event => event.id !== button.dataset.eventDelete);
      saveEvents();
      calendar();
    };
  });
}

function blankEvolutionRow(talla = '') {
  return { fecha: '', peso: '', talla, grasa: '', musculo: '', visceral: '', basal: '', adherencia: '', hambre: '', actividad: '', medic: '', obs: '' };
}

function consultaToEvolutionRow(consulta = {}) {
  return {
    source: 'consulta',
    consultaId: consulta.id,
    fecha: consulta.f_fecha_consulta || '',
    peso: consulta.f_peso_hab || '',
    talla: consulta.f_talla_hab || '',
    grasa: consulta.f_grasa || '',
    musculo: consulta.f_musculo || '',
    visceral: consulta.f_visceral || '',
    basal: consulta.f_basal || '',
    adherencia: consulta.f_adherencia || '',
    hambre: consulta.f_hambre || '',
    actividad: consulta.f_actividad || '',
    medic: consulta.f_medicacion || '',
    obs: consulta.f_observaciones || consulta.f_sintomas || consulta.f_objetivo || '',
  };
}

function carnetRows(patient) {
  if (!patient) return [];
  return [
    ...(patient.consultas || []).map(consultaToEvolutionRow),
    ...(patient.evolRows || []).filter(row => row.source !== 'consulta'),
  ].filter(row => row.fecha || row.peso || row.obs || row.actividad || row.hambre);
}

function rowBmi(row = {}) {
  const weight = parseFloat(row.peso);
  const height = parseFloat(row.talla);
  return weight && height ? (weight / (height * height)).toFixed(1) : '';
}

function buildCarnetSummary(patient) {
  const name = patientName(patient) || 'Paciente';
  const rows = carnetRows(patient);
  const lines = [`Resumen de consultas - ${name}`];

  if (!rows.length) {
    lines.push('Sin consultas o controles cargados todavía.');
    return lines.join('\n');
  }

  rows.forEach((row, index) => {
    const bmi = rowBmi(row) || '—';
    lines.push(
      '',
      `${index + 1}. ${formatDate(row.fecha)}`,
      `Peso: ${row.peso || '—'} kg · IMC: ${bmi}`,
    );
    if (row.talla) lines.push(`Talla: ${row.talla} m`);
    if (row.grasa || row.musculo || row.visceral) {
      lines.push(`Composición: grasa ${row.grasa || '—'}% · músculo ${row.musculo || '—'}% · visceral ${row.visceral || '—'}`);
    }
    if (row.adherencia) lines.push(`Adherencia: ${row.adherencia}/10`);
    if (row.hambre) lines.push(`Hambre: ${row.hambre}`);
    if (row.actividad) lines.push(`Actividad física: ${row.actividad}`);
    if (row.medic) lines.push(`Medicación/suplementos: ${row.medic}`);
    if (row.obs) lines.push(`Observaciones: ${row.obs}`);
  });

  const firstWeight = parseFloat(rows.find(row => row.peso)?.peso || '');
  const lastWeight = parseFloat([...rows].reverse().find(row => row.peso)?.peso || '');
  if (!Number.isNaN(firstWeight) && !Number.isNaN(lastWeight) && rows.length > 1) {
    const diff = (lastWeight - firstWeight).toFixed(1);
    lines.push('', `Cambio de peso total: ${diff > 0 ? '+' : ''}${diff} kg`);
  }

  return lines.join('\n');
}

function carnet() {
  const body = document.querySelector('#carnetBody');
  const patient = migratePatient(activePatient());
  if (!body) return;

  const rows = carnetRows(patient);
  if (!patient) {
    body.innerHTML = '<tr><td colspan="4" class="notice">Seleccioná un paciente para ver su carnet.</td></tr>';
  } else if (!rows.length) {
    body.innerHTML = '<tr><td colspan="4" class="notice">Sin controles cargados.</td></tr>';
  } else {
    body.innerHTML = rows.map(row => `
      <tr>
        <td>${escapeHtml(formatDate(row.fecha))}</td>
        <td>${escapeHtml(row.peso || '—')}</td>
        <td>${escapeHtml(rowBmi(row) || '—')}</td>
        <td>${escapeHtml(row.obs || row.actividad || row.hambre || '—')}</td>
      </tr>
    `).join('');
  }

  const summaryButton = document.querySelector('#generateCarnetSummary');
  const summaryCard = document.querySelector('#carnetSummaryCard');
  const summaryText = document.querySelector('#carnetSummaryText');
  if (summaryButton && summaryCard && summaryText) {
    summaryButton.onclick = () => {
      summaryText.textContent = buildCarnetSummary(patient);
      summaryCard.hidden = false;
    };
  }

  const copyButton = document.querySelector('#copyCarnetSummary');
  if (copyButton && summaryText) {
    copyButton.onclick = async () => {
      try {
        await navigator.clipboard.writeText(summaryText.textContent);
        copyButton.textContent = 'Copiado';
        setTimeout(() => { copyButton.textContent = 'Copiar'; }, 1600);
      } catch (error) {
        alert('No se pudo copiar automáticamente. Podés seleccionar el texto y copiarlo manualmente.');
      }
    };
  }
}

function syncEvolutionRowToConsulta(patient, row) {
  const consulta = patient?.consultas?.find(item => item.id === row.consultaId);
  if (!consulta) return;
  consulta.f_fecha_consulta = row.fecha || '';
  consulta.f_peso_hab = row.peso || '';
  consulta.f_talla_hab = row.talla || '';
  consulta.f_grasa = row.grasa || '';
  consulta.f_musculo = row.musculo || '';
  consulta.f_visceral = row.visceral || '';
  consulta.f_basal = row.basal || '';
  consulta.f_adherencia = row.adherencia || '';
  consulta.f_hambre = row.hambre || '';
  consulta.f_actividad = row.actividad || '';
  consulta.f_medicacion = row.medic || '';
  consulta.f_observaciones = row.obs || '';
  consulta.updatedAt = new Date().toISOString();
  patient.ficha = { ...(patient.fichaBase || {}), ...(patient.consultas[patient.consultas.length - 1] || {}) };
}

function saveEvolution(rows = []) {
  const patient = activePatient();
  if (!patient) return;
  patient.evolRows = rows.filter(row => row.source !== 'consulta');
  savePatients();
}

function evolution() {
  const body = document.querySelector('#evolutionBody');
  if (!body) return;

  const patient = migratePatient(activePatient());
  if (!patient) {
    body.innerHTML = '<tr><td colspan="15" class="notice">Seleccioná un paciente para ver su evolución.</td></tr>';
    return;
  }

  let rows = [
    ...(patient.consultas || []).map(consultaToEvolutionRow),
    ...(patient.evolRows || []).filter(row => row.source !== 'consulta'),
  ];
  const emptyMessage = '<tr><td colspan="15" class="notice">Todavía no hay consultas guardadas para este paciente.</td></tr>';

  const render = () => {
    body.innerHTML = '';
    if (!rows.length) {
      body.innerHTML = emptyMessage;
      return;
    }
    let previousWeight = null;
    rows.forEach((row, index) => {
      if (!row.talla && index > 0) row.talla = rows[index - 1].talla || '';
      const weight = parseFloat(row.peso);
      const height = parseFloat(row.talla);
      const bmi = weight && height ? (weight / (height * height)).toFixed(1) : '—';
      const change = weight && !Number.isNaN(weight) && previousWeight !== null ? (weight - previousWeight).toFixed(1) : '—';
      if (!Number.isNaN(weight)) previousWeight = weight;

      const tr = document.createElement('tr');
      const fields = [['fecha', 'date'], ['peso', 'number'], ['talla', 'number'], ['grasa', 'number'], ['musculo', 'number'], ['visceral', 'number'], ['basal', 'number'], ['adherencia', 'number'], ['hambre', 'text'], ['actividad', 'text'], ['medic', 'text'], ['obs', 'text']];
      const dateCell = document.createElement('td');
      const dateInput = document.createElement('input');
      dateInput.type = 'date';
      dateInput.value = row.fecha || '';
      dateCell.appendChild(dateInput);
      tr.appendChild(dateCell);

      fields.slice(1).forEach(([field, type]) => {
        const cell = document.createElement('td');
        const input = document.createElement('input');
        input.type = type;
        input.value = row[field] || '';
        if (type === 'number') input.step = field === 'adherencia' ? '1' : '0.1';
        cell.appendChild(input);
        input.addEventListener('input', () => {
          row[field] = input.value;
          if (row.source === 'consulta') syncEvolutionRowToConsulta(patient, row);
          saveEvolution(rows);
          render();
        });
        tr.appendChild(cell);
      });

      dateInput.addEventListener('input', () => {
        row.fecha = dateInput.value;
        if (row.source === 'consulta') syncEvolutionRowToConsulta(patient, row);
        saveEvolution(rows);
      });

      const bmiCell = document.createElement('td');
      bmiCell.textContent = bmi;
      tr.insertBefore(bmiCell, tr.children[3]);
      const changeCell = document.createElement('td');
      changeCell.textContent = change === '—' ? '—' : `${change > 0 ? '+' : ''}${change}`;
      tr.insertBefore(changeCell, tr.children[4]);

      const actionCell = document.createElement('td');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'secondary';
      remove.textContent = '✕';
      remove.onclick = () => {
        if (row.source === 'consulta') {
          alert('Este control viene de una ficha. Para conservar el historial, no se elimina desde Evolución.');
          return;
        }
        rows.splice(index, 1);
        if (!rows.length) rows = [blankEvolutionRow()];
        saveEvolution(rows);
        render();
      };
      actionCell.appendChild(remove);
      tr.appendChild(actionCell);
      body.appendChild(tr);
    });
  };

  render();
  const add = document.querySelector('#addEvolution');
  if (add) add.onclick = () => {
    const last = rows[rows.length - 1];
    const id = Date.now().toString();
    const consulta = {
      id,
      createdAt: new Date().toISOString(),
      f_fecha_consulta: todayISO(),
      f_talla_hab: last?.talla || patient?.ficha?.f_talla_hab || '',
    };
    patient.consultas = patient.consultas || [];
    patient.consultas.push(consulta);
    activeConsultaId = id;
    rows.push(consultaToEvolutionRow(consulta));
    patient.ficha = { ...(patient.fichaBase || {}), ...consulta };
    savePatients();
    render();
  };

  const pull = document.querySelector('#pullEvolution');
  if (pull) pull.onclick = () => {
    const fichaData = patient?.ficha || {};
    const id = Date.now().toString();
    const consulta = {
      id,
      createdAt: new Date().toISOString(),
      f_fecha_consulta: fichaData.f_fecha_eval || fichaData.f_fecha_consulta || todayISO(),
      f_peso_hab: fichaData.f_peso_act || fichaData.f_peso_hab || '',
      f_talla_hab: fichaData.f_talla_act || fichaData.f_talla_hab || '',
      f_grasa: fichaData.f_grasa || '',
      f_musculo: fichaData.f_musculo || '',
      f_visceral: fichaData.f_visceral || '',
      f_actividad: fichaData.f_actividad || '',
    };
    patient.consultas = patient.consultas || [];
    patient.consultas.push(consulta);
    activeConsultaId = id;
    rows.push(consultaToEvolutionRow(consulta));
    patient.ficha = { ...(patient.fichaBase || {}), ...consulta };
    savePatients();
    render();
  };
}

async function start() {
  try {
    await loadRemoteData();
  } catch (error) {
    console.error('No se pudo cargar Supabase, se usa localStorage', error);
  }
  seed();
  if (activeId && !patients.some(patient => patient.id === activeId)) {
    activeId = '';
    localStorage.removeItem(ACTIVE_KEY);
  }
  layout();
  patientSelector();
  ficha();
  fillPatient();
  calendar();
  evolution();
  carnet();
}

document.addEventListener('DOMContentLoaded', start);
