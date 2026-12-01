const CONFIG = {
  dni: {
    label: 'Número de DNI',
    length: 8,
    placeholder: 'Ej: 12345678',
    helper: 'Ingresa los 8 dígitos del Documento Nacional de Identidad.',
    endpoint: '/api/dni/',
  },
  ruc: {
    label: 'Número de RUC',
    length: 11,
    placeholder: 'Ej: 20131312955',
    helper: 'Ingresa los 11 dígitos del Registro Único de Contribuyentes.',
    endpoint: '/api/ruc/',
  },
};

const HISTORY_KEY = 'apisperu_consulta_history_v1';
const MAX_HISTORY = 8;

let currentType = 'dni';
let lastCopyText = '';

const tabs = document.querySelectorAll('.tab');
const form = document.getElementById('query-form');
const docLabel = document.getElementById('doc-label');
const docInput = document.getElementById('doc-input');
const charCounter = document.getElementById('char-counter');
const helperText = document.getElementById('helper-text');
const clearBtn = document.getElementById('clear-btn');
const submitBtn = document.getElementById('submit-btn');
const btnText = submitBtn.querySelector('.btn-text');
const spinner = submitBtn.querySelector('.spinner');
const errorBox = document.getElementById('error-box');
const errorMessage = document.getElementById('error-message');
const resultCard = document.getElementById('result-card');
const resultTypeBadge = document.getElementById('result-type-badge');
const resultTitle = document.getElementById('result-title');
const resultGrid = document.getElementById('result-grid');
const copyBtn = document.getElementById('copy-btn');
const copyTextEl = document.getElementById('copy-text');
const historySection = document.getElementById('history-section');
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history-btn');

function updateCounter() {
  const targetLen = CONFIG[currentType].length;
  const len = docInput.value.length;
  charCounter.textContent = `${len} / ${targetLen} dígitos`;
  charCounter.classList.toggle('valid', len === targetLen);
  clearBtn.classList.toggle('hidden', len === 0);
}

function setTab(type) {
  currentType = type;
  tabs.forEach((tab) => {
    const isActive = tab.dataset.type === type;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });

  const cfg = CONFIG[type];
  docLabel.textContent = cfg.label;
  docInput.maxLength = cfg.length;
  docInput.placeholder = cfg.placeholder;
  docInput.value = '';
  helperText.textContent = cfg.helper;
  hideError();
  resultCard.classList.add('hidden');
  updateCounter();
  docInput.focus();
}

function showError(msg) {
  errorMessage.textContent = msg;
  errorBox.classList.remove('hidden');
}

function hideError() {
  errorBox.classList.add('hidden');
  errorMessage.textContent = '';
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  btnText.textContent = isLoading ? 'Consultando...' : 'Consultar';
  spinner.classList.toggle('hidden', !isLoading);
}

function createField(label, value, { fullWidth = false, pill = false } = {}) {
  const item = document.createElement('div');
  item.className = `field-item${fullWidth ? ' full-width' : ''}`;

  const labelEl = document.createElement('span');
  labelEl.className = 'field-label';
  labelEl.textContent = label;

  const valueEl = document.createElement('div');
  valueEl.className = 'field-value';

  if (pill && value) {
    const badge = document.createElement('span');
    const isOk = value === 'ACTIVO' || value === 'HABIDO';
    badge.className = `status-pill ${isOk ? 'ok' : 'warn'}`;
    badge.textContent = value;
    valueEl.appendChild(badge);
  } else {
    valueEl.textContent = value || '—';
  }

  item.append(labelEl, valueEl);
  return item;
}

function renderDniResult(data) {
  const fullName = [data.nombres, data.apellidoPaterno, data.apellidoMaterno]
    .filter(Boolean)
    .join(' ');

  resultTypeBadge.textContent = 'DNI';
  resultTitle.textContent = fullName || 'Resultado encontrado';
  resultGrid.innerHTML = '';

  const codVerif =
    data.codVerifica !== undefined && data.codVerifica !== null
      ? `${data.codVerifica}${data.codVerificaLetra ? ` (${data.codVerificaLetra})` : ''}`
      : '—';

  resultGrid.append(
    createField('Nombres', data.nombres),
    createField('Número de DNI', data.dni),
    createField('Apellido Paterno', data.apellidoPaterno),
    createField('Apellido Materno', data.apellidoMaterno),
    createField('Nombre Completo', fullName, { fullWidth: true }),
    createField('Código de Verificación', codVerif)
  );

  lastCopyText = [
    `DNI: ${data.dni}`,
    `Nombres: ${data.nombres || ''}`,
    `Apellido Paterno: ${data.apellidoPaterno || ''}`,
    `Apellido Materno: ${data.apellidoMaterno || ''}`,
    `Código de Verificación: ${codVerif}`,
  ].join('\n');

  resultCard.classList.remove('hidden');
}

function renderRucResult(data) {
  resultTypeBadge.textContent = 'RUC';
  resultTitle.textContent = data.razonSocial || 'Resultado encontrado';
  resultGrid.innerHTML = '';

  const ubicacion = [data.departamento, data.provincia, data.distrito]
    .filter(Boolean)
    .join(' / ');

  resultGrid.append(
    createField('Número de RUC', data.ruc),
    createField('Nombre Comercial', data.nombreComercial),
    createField('Estado', data.estado, { pill: true }),
    createField('Condición', data.condicion, { pill: true }),
    createField('Dirección Fiscal', data.direccion, { fullWidth: true }),
    createField('Ubicación', ubicacion),
    createField('Ubigeo', data.ubigeo)
  );

  lastCopyText = [
    `RUC: ${data.ruc}`,
    `Razón Social: ${data.razonSocial || ''}`,
    `Estado: ${data.estado || ''}`,
    `Condición: ${data.condicion || ''}`,
    `Dirección: ${data.direccion || ''}`,
    `Ubicación: ${ubicacion}`,
  ].join('\n');

  resultCard.classList.remove('hidden');
}

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

function saveToHistory(type, number, title) {
  const list = loadHistory().filter((item) => !(item.type === type && item.number === number));
  list.unshift({ type, number, title });
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
  renderHistory();
}

function renderHistory() {
  const list = loadHistory();
  historySection.classList.toggle('hidden', list.length === 0);
  historyList.innerHTML = '';

  for (const item of list) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'history-chip';
    chip.title = item.title || item.number;

    const typeSpan = document.createElement('span');
    typeSpan.className = 'history-chip-type';
    typeSpan.textContent = item.type;

    const textSpan = document.createElement('span');
    const shortTitle = item.title
      ? item.title.length > 26
        ? `${item.title.slice(0, 26)}…`
        : item.title
      : '';
    textSpan.textContent = shortTitle ? `${item.number} · ${shortTitle}` : item.number;

    chip.append(typeSpan, textSpan);
    chip.addEventListener('click', () => {
      if (currentType !== item.type) {
        setTab(item.type);
      }
      docInput.value = item.number;
      updateCounter();
      performQuery(item.type, item.number);
    });

    historyList.appendChild(chip);
  }
}

async function performQuery(type, value) {
  const cfg = CONFIG[type];
  if (!new RegExp(`^\\d{${cfg.length}}$`).test(value)) {
    showError(`Por favor ingresa exactamente ${cfg.length} dígitos numéricos.`);
    return;
  }

  hideError();
  setLoading(true);
  resultCard.classList.add('hidden');

  try {
    const res = await fetch(`${cfg.endpoint}${value}`);
    const data = await res.json();

    if (!res.ok || data.success === false) {
      showError(data.message || 'No se encontraron resultados para el número ingresado.');
      return;
    }

    if (type === 'dni') {
      renderDniResult(data);
      const fullName = [data.nombres, data.apellidoPaterno, data.apellidoMaterno]
        .filter(Boolean)
        .join(' ');
      saveToHistory('dni', data.dni || value, fullName);
    } else {
      renderRucResult(data);
      saveToHistory('ruc', data.ruc || value, data.razonSocial);
    }
  } catch {
    showError('Error de conexión con el servidor. Verifica que esté encendido.');
  } finally {
    setLoading(false);
  }
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => setTab(tab.dataset.type));
});

docInput.addEventListener('input', () => {
  const digitsOnly = docInput.value.replace(/\D/g, '');
  if (docInput.value !== digitsOnly) {
    docInput.value = digitsOnly;
  }
  hideError();
  updateCounter();
});

clearBtn.addEventListener('click', () => {
  docInput.value = '';
  hideError();
  updateCounter();
  docInput.focus();
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  performQuery(currentType, docInput.value.trim());
});

copyBtn.addEventListener('click', async () => {
  if (!lastCopyText) return;
  try {
    await navigator.clipboard.writeText(lastCopyText);
    copyTextEl.textContent = '¡Copiado!';
    setTimeout(() => {
      copyTextEl.textContent = 'Copiar datos';
    }, 1800);
  } catch {
    copyTextEl.textContent = 'Error al copiar';
  }
});

clearHistoryBtn.addEventListener('click', () => {
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
});

updateCounter();
renderHistory();
