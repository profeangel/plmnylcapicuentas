(() => {
  'use strict';

  const CONFIG = window.CAPICUENTAS_CONFIG || {
    APPS_SCRIPT_URL: '',
    ENTITIES: { ENYEL: 'Enyel', PALEMA: 'Palema', AZUL: 'Azul' },
    CURRENCY_SYMBOL: '$',
    LOCALE: 'es-CL'
  };

  const ENYEL = CONFIG.ENTITIES?.ENYEL || 'Enyel';
  const PALEMA = CONFIG.ENTITIES?.PALEMA || 'Palema';
  const AZUL = CONFIG.ENTITIES?.AZUL || 'Azul';
  const CURRENCY = CONFIG.CURRENCY_SYMBOL || '$';
  const ALL_ENTITIES = [ENYEL, PALEMA, AZUL];

  const APPS_SCRIPT_URL = String(CONFIG.APPS_SCRIPT_URL || '').trim();
  const IS_DEMO = APPS_SCRIPT_URL.length === 0;

  const STORAGE_DEMO_KEY = 'capicuentas_demo_v1';
  const STORAGE_CACHE_KEY = 'capicuentas_cache_v1';

  const MONTHS_ES = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];

  const state = {
    movimientos: [],
    saldoAzul: null,
    historialSaldoAzul: [],
    filterMonth: getCurrentYearMonth(),
    filterAllMonths: false,
    filterPair: 'all',
    activeTab: 'deuda',
    editingId: null,
    editingOriginalTipo: null,
    isSyncing: false,
    deferredInstallPrompt: null
  };

  // --- DOM Helpers ---
  const $ = (id) => document.getElementById(id);

  const els = {
    btnSync: $('btn-sync'),
    btnInfo: $('btn-info'),
    demoBanner: $('demo-banner'),
    btnOpenInfoBanner: $('btn-open-info-banner'),

    azulBalanceAmount: $('azul-balance-amount'),
    azulBalanceMeta: $('azul-balance-meta'),
    btnUpdateAzul: $('btn-update-azul'),
    btnToggleAzulHistory: $('btn-toggle-azul-history'),
    azulHistoryPanel: $('azul-history-panel'),
    azulHistoryList: $('azul-history-list'),

    balancesList: $('balances-list'),

    movementsSummary: $('movements-summary'),
    btnPrevMonth: $('btn-prev-month'),
    monthLabel: $('month-label'),
    btnNextMonth: $('btn-next-month'),
    btnAllMonths: $('btn-all-months'),
    movementsList: $('movements-list'),
    btnNewMovement: $('btn-new-movement'),

    // Modal Movement
    modalMovement: $('modal-movement'),
    modalMovementTitle: $('modal-movement-title'),
    btnCloseMovement: $('btn-close-movement'),
    movementTabs: $('movement-tabs'),
    formMovement: $('form-movement'),
    panelStandard: $('panel-standard'),
    panelCuota: $('panel-cuota'),

    labelDe: $('label-de'),
    labelPara: $('label-para'),
    selectDe: $('select-de'),
    selectPara: $('select-para'),
    btnSwapEntities: $('btn-swap-entities'),
    inputMonto: $('input-monto'),
    btnHalfMonto: $('btn-half-monto'),
    inputAsunto: $('input-asunto'),
    inputFecha: $('input-fecha'),
    inputNotas: $('input-notas'),
    movementPreview: $('movement-preview'),

    cuotaMonth: $('cuota-month'),
    inputCuotaTotal: $('input-cuota-total'),
    btnSplitCuota: $('btn-split-cuota'),
    inputCuotaEnyel: $('input-cuota-enyel'),
    inputCuotaPalema: $('input-cuota-palema'),
    inputCuotaAsunto: $('input-cuota-asunto'),
    inputCuotaFecha: $('input-cuota-fecha'),
    inputCuotaNotas: $('input-cuota-notas'),
    cuotaPreview: $('cuota-preview'),

    deleteConfirmBox: $('delete-confirm-box'),
    btnCancelDelete: $('btn-cancel-delete'),
    btnConfirmDelete: $('btn-confirm-delete'),
    btnDeleteMovement: $('btn-delete-movement'),
    btnSubmitMovement: $('btn-submit-movement'),

    // Modal Saldo Azul
    modalAzul: $('modal-azul'),
    btnCloseAzul: $('btn-close-azul'),
    formAzul: $('form-azul'),
    inputAzulMonto: $('input-azul-monto'),
    inputAzulNota: $('input-azul-nota'),
    btnSubmitAzul: $('btn-submit-azul'),

    // Modal Info
    modalInfo: $('modal-info'),
    btnCloseInfo: $('btn-close-info'),
    infoConnectionStatus: $('info-connection-status'),
    pwaInstallBox: $('pwa-install-box'),
    btnPwaInstall: $('btn-pwa-install'),
    demoControlsBox: $('demo-controls-box'),
    btnDemoSeed: $('btn-demo-seed'),
    btnDemoClear: $('btn-demo-clear'),

    toastContainer: $('toast-container')
  };

  // --- Date & Format Utilities ---
  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getCurrentYearMonth() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatYearMonthLabel(ym) {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || '';
    const [y, m] = ym.split('-');
    const idx = parseInt(m, 10) - 1;
    const monthName = MONTHS_ES[idx] || m;
    return `${monthName.charAt(0).toUpperCase() + monthName.slice(1)} ${y}`;
  }

  function shiftYearMonth(ym, delta) {
    const [yStr, mStr] = ym.split('-');
    const date = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1 + delta, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatCLP(amount) {
    const num = Math.round(Math.abs(Number(amount) || 0));
    const withDots = String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${CURRENCY}${withDots}`;
  }

  function formatNumberInputString(num) {
    const clean = Math.round(Math.abs(Number(num) || 0));
    if (!clean) return '';
    return String(clean).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function parseAmountInput(str) {
    const digits = String(str || '').replace(/[^\d]/g, '');
    if (!digits) return 0;
    return parseInt(digits, 10) || 0;
  }

  function formatShortDate(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return isoDate || '';
    const [y, m, d] = isoDate.slice(0, 10).split('-');
    const mIdx = parseInt(m, 10) - 1;
    const shortMonths = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${parseInt(d, 10)} ${shortMonths[mIdx] || m} ${y}`;
  }

  function formatTimestamp(isoTs) {
    if (!isoTs) return '';
    const date = new Date(isoTs);
    if (Number.isNaN(date.getTime())) return isoTs;
    const day = date.getDate();
    const month = MONTHS_ES[date.getMonth()]?.slice(0, 3) || '';
    const hours = String(date.getHours()).padStart(2, '0');
    const mins = String(date.getMinutes()).padStart(2, '0');
    return `${day} ${month}, ${hours}:${mins}`;
  }

  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `cap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, isError = false) {
    const toast = document.createElement('div');
    toast.className = `toast${isError ? ' toast-error' : ''}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3200);
  }

  function attachAmountFormatter(inputEl, onChange) {
    inputEl.addEventListener('input', () => {
      const digits = inputEl.value.replace(/[^\d]/g, '');
      const formatted = digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
      inputEl.value = formatted;
      if (typeof onChange === 'function') onChange();
    });
  }

  // --- Demo Seed Data ---
  function createDemoSeedData() {
    const ym = getCurrentYearMonth();
    const today = getTodayISO();
    const day01 = `${ym}-01`;
    const day05 = `${ym}-05`;
    const monthTitle = formatYearMonthLabel(ym);
    const nowIso = new Date().toISOString();

    return {
      movimientos: [
        {
          id: 'demo-1',
          fecha: day01,
          tipo: 'cuota',
          de: ENYEL,
          para: AZUL,
          monto: 150000,
          asunto: `Cuota mensual ${monthTitle}`,
          notas: 'Aporte mensual acordado',
          creadoEn: nowIso
        },
        {
          id: 'demo-2',
          fecha: day01,
          tipo: 'cuota',
          de: PALEMA,
          para: AZUL,
          monto: 150000,
          asunto: `Cuota mensual ${monthTitle}`,
          notas: 'Aporte mensual acordado',
          creadoEn: nowIso
        },
        {
          id: 'demo-3',
          fecha: day05,
          tipo: 'pago',
          de: PALEMA,
          para: AZUL,
          monto: 100000,
          asunto: 'Transferencia parcial a Azul',
          notas: 'Falta transferir el resto',
          creadoEn: nowIso
        },
        {
          id: 'demo-4',
          fecha: today,
          tipo: 'deuda',
          de: PALEMA,
          para: ENYEL,
          monto: 14500,
          asunto: 'Mitad almuerzo sushi',
          notas: 'Enyel pagó el total ($29.000)',
          creadoEn: nowIso
        }
      ],
      saldoAzul: {
        fecha: nowIso,
        monto: 420000,
        nota: 'Saldo ejemplo antes de cuentas del mes'
      },
      historialSaldoAzul: [
        {
          fecha: nowIso,
          monto: 420000,
          nota: 'Saldo ejemplo antes de cuentas del mes'
        }
      ]
    };
  }

  // --- Storage & API Layer ---
  function saveDemoData(data) {
    localStorage.setItem(STORAGE_DEMO_KEY, JSON.stringify(data));
  }

  function loadDemoData() {
    const raw = localStorage.getItem(STORAGE_DEMO_KEY);
    if (!raw) {
      const seed = createDemoSeedData();
      saveDemoData(seed);
      return seed;
    }
    try {
      return JSON.parse(raw);
    } catch {
      const seed = createDemoSeedData();
      saveDemoData(seed);
      return seed;
    }
  }

  function applyRemoteState(data) {
    state.movimientos = Array.isArray(data.movimientos) ? data.movimientos : [];
    state.saldoAzul = data.saldoAzul || null;
    state.historialSaldoAzul = Array.isArray(data.historialSaldoAzul) ? data.historialSaldoAzul : [];

    if (!IS_DEMO) {
      localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify({
        movimientos: state.movimientos,
        saldoAzul: state.saldoAzul,
        historialSaldoAzul: state.historialSaldoAzul
      }));
    }
    renderAll();
  }

  function setSyncing(flag) {
    state.isSyncing = flag;
    els.btnSync.classList.toggle('spinning', flag);
    els.btnSync.disabled = flag;
  }

  async function fetchInitialData() {
    if (IS_DEMO) {
      const data = loadDemoData();
      applyRemoteState(data);
      return;
    }

    // Pintado instantáneo desde caché local si existe
    const cachedRaw = localStorage.getItem(STORAGE_CACHE_KEY);
    if (cachedRaw) {
      try {
        applyRemoteState(JSON.parse(cachedRaw));
      } catch (_) {}
    }

    setSyncing(true);
    try {
      const sep = APPS_SCRIPT_URL.includes('?') ? '&' : '?';
      const res = await fetch(`${APPS_SCRIPT_URL}${sep}action=getAll`, {
        method: 'GET',
        redirect: 'follow'
      });
      const json = await res.json();
      if (!json.ok) {
        throw new Error(json.error || 'Error al leer datos desde Google Sheets.');
      }
      applyRemoteState(json);
    } catch (err) {
      showToast(`No se pudo sincronizar: ${err.message}`, true);
    } finally {
      setSyncing(false);
    }
  }

  async function sendMutation(payload) {
    if (IS_DEMO) {
      const data = loadDemoData();
      if (payload.action === 'add') {
        const items = Array.isArray(payload.items) ? payload.items : [];
        data.movimientos.push(...items);
      } else if (payload.action === 'update') {
        const idx = data.movimientos.findIndex((m) => m.id === payload.item.id);
        if (idx !== -1) {
          data.movimientos[idx] = { ...data.movimientos[idx], ...payload.item };
        }
      } else if (payload.action === 'delete') {
        data.movimientos = data.movimientos.filter((m) => m.id !== payload.id);
      } else if (payload.action === 'updateSaldoAzul') {
        const entry = {
          fecha: payload.fecha || new Date().toISOString(),
          monto: Math.round(Number(payload.monto) || 0),
          nota: String(payload.nota || '').trim()
        };
        data.saldoAzul = entry;
        data.historialSaldoAzul = [entry, ...(data.historialSaldoAzul || [])].slice(0, 20);
      }
      saveDemoData(data);
      applyRemoteState(data);
      return true;
    }

    setSyncing(true);
    try {
      const res = await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow'
      });
      const json = await res.json();
      if (!json.ok) {
        throw new Error(json.error || 'Error al guardar en Google Sheets.');
      }
      applyRemoteState(json);
      return true;
    } catch (err) {
      showToast(`Error al guardar: ${err.message}`, true);
      return false;
    } finally {
      setSyncing(false);
    }
  }

  // --- Balance Calculation Engine (3 Separate Pairwise Balances) ---
  function computePairBalance(movimientos, entityA, entityB) {
    let net = 0; // net > 0 => A le debe a B; net < 0 => B le debe a A
    for (const m of movimientos) {
      const monto = Math.round(Number(m.monto) || 0);
      if (monto <= 0) continue;

      if (m.tipo === 'deuda' || m.tipo === 'cuota') {
        if (m.de === entityA && m.para === entityB) net += monto;
        else if (m.de === entityB && m.para === entityA) net -= monto;
      } else if (m.tipo === 'pago') {
        if (m.de === entityA && m.para === entityB) net -= monto;
        else if (m.de === entityB && m.para === entityA) net += monto;
      }
    }

    if (net > 0) {
      return { entityA, entityB, debtor: entityA, creditor: entityB, amount: net };
    }
    if (net < 0) {
      return { entityA, entityB, debtor: entityB, creditor: entityA, amount: Math.abs(net) };
    }
    return { entityA, entityB, debtor: null, creditor: null, amount: 0 };
  }

  // --- Rendering ---
  function renderAll() {
    renderHeaderAndMode();
    renderAzulCard();
    renderBalances();
    renderMonthControls();
    renderMovements();
  }

  function renderHeaderAndMode() {
    els.demoBanner.classList.toggle('hidden', !IS_DEMO);
    els.demoControlsBox.classList.toggle('hidden', !IS_DEMO);
    els.infoConnectionStatus.textContent = IS_DEMO
      ? 'Modo Demo local (guardado en este navegador)'
      : 'Conectado a Google Sheets vía Apps Script';
  }

  function renderAzulCard() {
    const s = state.saldoAzul;
    if (!s) {
      els.azulBalanceAmount.textContent = '$0';
      els.azulBalanceMeta.textContent = 'Sin saldo registrado todavía · Toca Actualizar';
    } else {
      els.azulBalanceAmount.textContent = formatCLP(s.monto);
      const timeStr = formatTimestamp(s.fecha);
      els.azulBalanceMeta.textContent = s.nota
        ? `Actualizado: ${timeStr} · ${s.nota}`
        : `Actualizado: ${timeStr}`;
    }

    const history = state.historialSaldoAzul || [];
    if (history.length === 0) {
      els.azulHistoryList.innerHTML = '<li class="azul-history-item"><span>No hay actualizaciones previas.</span></li>';
    } else {
      els.azulHistoryList.innerHTML = history
        .map((item) => `
          <li class="azul-history-item">
            <div>
              <strong>${escapeHtml(formatTimestamp(item.fecha))}</strong>
              ${item.nota ? `<span class="azul-history-note">${escapeHtml(item.nota)}</span>` : ''}
            </div>
            <span class="azul-history-amount">${formatCLP(item.monto)}</span>
          </li>
        `)
        .join('');
    }
  }

  const TANGERINE_SVG = (size = 18) => `
    <svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true" style="display:inline-block;vertical-align:middle;flex-shrink:0;">
      <ellipse cx="16" cy="19" rx="10" ry="8.5" fill="#F59432"/>
      <ellipse cx="13" cy="16" rx="3" ry="1.8" fill="#FFC37A" opacity="0.85"/>
      <path d="M16 11 C16 7.5 17.5 6 19 5.5" fill="none" stroke="#5A3E2E" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M17.5 9 C22 5.5 27.5 7 26.5 11.5 C23 12.5 19.5 11.5 17.5 9 Z" fill="#2AAD67"/>
    </svg>
  `;

  const CAPY_EMPTY_SVG = `
    <svg class="empty-state-capy" viewBox="0 0 96 96" aria-hidden="true">
      <rect width="96" height="96" rx="28" fill="#FEF4F8"/>
      <ellipse cx="29" cy="39" rx="7" ry="8" fill="#B7835B"/>
      <ellipse cx="67" cy="39" rx="7" ry="8" fill="#B7835B"/>
      <ellipse cx="29" cy="40" rx="3.8" ry="4.5" fill="#F4C2D6"/>
      <ellipse cx="67" cy="40" rx="3.8" ry="4.5" fill="#F4C2D6"/>
      <rect x="20" y="38" width="56" height="42" rx="21" fill="#CE9A70"/>
      <ellipse cx="48" cy="63" rx="15" ry="10.5" fill="#B7835B"/>
      <ellipse cx="30" cy="59" rx="5.5" ry="3.2" fill="#E586AA" opacity="0.65"/>
      <ellipse cx="66" cy="59" rx="5.5" ry="3.2" fill="#E586AA" opacity="0.65"/>
      <path d="M32 51 Q35 48 38 51" fill="none" stroke="#3D2C27" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M58 51 Q61 48 64 51" fill="none" stroke="#3D2C27" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="48" cy="58" rx="4" ry="2.8" fill="#5A3E2E"/>
      <path d="M44 64 Q48 67.5 52 64" fill="none" stroke="#5A3E2E" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="48" cy="29" rx="12.5" ry="10" fill="#F59432"/>
      <ellipse cx="44" cy="25.5" rx="3.5" ry="2" fill="#FFC37A" opacity="0.8"/>
      <path d="M48 19.5 C48 15 49.5 13.5 51 13" fill="none" stroke="#5A3E2E" stroke-width="2" stroke-linecap="round"/>
      <path d="M50 17 C55.5 12.5 63 14.5 62 19.5 C57.5 21 53 20 50 17 Z" fill="#2AAD67"/>
    </svg>
  `;

  function renderBalances() {
    const pairs = [
      computePairBalance(state.movimientos, ENYEL, PALEMA),
      computePairBalance(state.movimientos, ENYEL, AZUL),
      computePairBalance(state.movimientos, PALEMA, AZUL)
    ];

    els.balancesList.innerHTML = pairs
      .map((pair) => {
        const isSettled = pair.amount === 0;
        let statusText = '¡Al día!';
        if (!isSettled) {
          statusText = pair.creditor === AZUL
            ? `${pair.debtor} debe a ${pair.creditor}`
            : `${pair.debtor} le debe a ${pair.creditor}`;
        }

        return `
          <article class="balance-row ${isSettled ? 'settled' : ''}">
            <div class="balance-left">
              <div class="pair-badges">
                <span class="entity-badge entity-${escapeHtml(pair.entityA)}">${escapeHtml(pair.entityA)}</span>
                <span class="pair-arrow">↔</span>
                <span class="entity-badge entity-${escapeHtml(pair.entityB)}">${escapeHtml(pair.entityB)}</span>
              </div>
              <p class="balance-status ${isSettled ? 'settled-text' : ''}">
                ${escapeHtml(statusText)}
                ${isSettled ? `<span class="settled-mandarina">${TANGERINE_SVG(16)}</span>` : ''}
              </p>
            </div>
            <div class="balance-right">
              <span class="balance-amount ${isSettled ? 'settled-amount' : ''}">
                ${isSettled ? '$0' : formatCLP(pair.amount)}
              </span>
              ${
                !isSettled
                  ? `<button class="btn-settle" type="button" data-settle-de="${escapeHtml(pair.debtor)}" data-settle-para="${escapeHtml(pair.creditor)}" data-settle-monto="${pair.amount}">Saldar</button>`
                  : ''
              }
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderMonthControls() {
    els.monthLabel.textContent = state.filterAllMonths
      ? 'Todos los meses'
      : formatYearMonthLabel(state.filterMonth);
    els.btnPrevMonth.disabled = state.filterAllMonths;
    els.btnNextMonth.disabled = state.filterAllMonths;
    els.btnAllMonths.classList.toggle('active', state.filterAllMonths);
    els.btnAllMonths.setAttribute('aria-pressed', String(state.filterAllMonths));
  }

  function getFilteredMovements() {
    return state.movimientos
      .filter((m) => {
        if (!state.filterAllMonths && m.fecha) {
          if (m.fecha.slice(0, 7) !== state.filterMonth) return false;
        }
        if (state.filterPair !== 'all') {
          const [p1, p2] = state.filterPair.split('|');
          const matchesDirect = m.de === p1 && m.para === p2;
          const matchesInverse = m.de === p2 && m.para === p1;
          if (!matchesDirect && !matchesInverse) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dCmp = String(b.fecha || '').localeCompare(String(a.fecha || ''));
        if (dCmp !== 0) return dCmp;
        return String(b.creadoEn || '').localeCompare(String(a.creadoEn || ''));
      });
  }

  function renderMovements() {
    const items = getFilteredMovements();
    els.movementsSummary.textContent = items.length === 1 ? '1 movimiento' : `${items.length} movimientos`;

    if (items.length === 0) {
      els.movementsList.innerHTML = `
        <div class="empty-state">
          ${CAPY_EMPTY_SVG}
          <p>Todo tranquilo por aquí · Aún no hay movimientos en este filtro</p>
        </div>
      `;
      return;
    }

    const typeMeta = {
      deuda: { icon: '↗', label: 'Deuda', cls: 'type-deuda', amountCls: 'amount-deuda' },
      pago: { icon: '✓', label: 'Abono', cls: 'type-pago', amountCls: 'amount-pago' },
      cuota: { icon: TANGERINE_SVG(20), label: 'Cuota', cls: 'type-cuota', amountCls: 'amount-cuota' }
    };

    els.movementsList.innerHTML = items
      .map((m) => {
        const meta = typeMeta[m.tipo] || typeMeta.deuda;
        const relationText = m.tipo === 'pago'
          ? `${m.de} pagó a ${m.para}`
          : `${m.de} → ${m.para}`;

        return `
          <button class="movement-card" type="button" data-edit-id="${escapeHtml(m.id)}">
            <div class="movement-left">
              <span class="movement-type-icon ${meta.cls}" aria-hidden="true">${meta.icon}</span>
              <div class="movement-info">
                <p class="movement-asunto">${escapeHtml(m.asunto || meta.label)}</p>
                <p class="movement-meta">
                  <span>${escapeHtml(relationText)}</span>
                  <span>·</span>
                  <span>${escapeHtml(formatShortDate(m.fecha))}</span>
                </p>
                ${m.notas ? `<p class="movement-note">${escapeHtml(m.notas)}</p>` : ''}
              </div>
            </div>
            <div class="movement-right">
              <div class="movement-amount ${meta.amountCls}">${formatCLP(m.monto)}</div>
              <span class="movement-badge ${meta.cls}">${meta.label}</span>
            </div>
          </button>
        `;
      })
      .join('');
  }

  // --- Movement Modal Logic ---
  function setActiveTab(tab) {
    state.activeTab = tab;
    const tabButtons = els.movementTabs.querySelectorAll('.segmented-tab');
    tabButtons.forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const isCuota = tab === 'cuota';
    els.panelStandard.classList.toggle('hidden', isCuota);
    els.panelCuota.classList.toggle('hidden', !isCuota);

    if (tab === 'deuda') {
      els.labelDe.textContent = '¿Quién debe?';
      els.labelPara.textContent = '¿A quién le debe?';
    } else if (tab === 'pago') {
      els.labelDe.textContent = '¿Quién paga / deposita?';
      els.labelPara.textContent = '¿A quién le paga?';
    }
    updatePreviews();
  }

  function ensureDistinctEntities(changedSelect) {
    const de = els.selectDe.value;
    const para = els.selectPara.value;
    if (de === para) {
      const other = ALL_ENTITIES.find((e) => e !== de) || PALEMA;
      if (changedSelect === 'de') {
        els.selectPara.value = other;
      } else {
        els.selectDe.value = other;
      }
    }
    updatePreviews();
  }

  function updatePreviews() {
    if (state.activeTab === 'cuota') {
      const mEnyel = parseAmountInput(els.inputCuotaEnyel.value);
      const mPalema = parseAmountInput(els.inputCuotaPalema.value);
      const parts = [];
      if (mEnyel > 0) parts.push(`${ENYEL} deberá ${formatCLP(mEnyel)} a ${AZUL}`);
      if (mPalema > 0) parts.push(`${PALEMA} deberá ${formatCLP(mPalema)} a ${AZUL}`);
      els.cuotaPreview.textContent = parts.length > 0
        ? `Se registrará: ${parts.join(' y ')}.`
        : 'Ingresa el monto que le toca aportar a Enyel y/o Palema hacia Azul.';
      return;
    }

    const de = els.selectDe.value;
    const para = els.selectPara.value;
    const monto = parseAmountInput(els.inputMonto.value);
    if (monto <= 0) {
      els.movementPreview.textContent = 'Completa el monto para ver el resumen.';
      return;
    }
    if (state.activeTab === 'pago') {
      els.movementPreview.textContent = `${de} paga/deposita ${formatCLP(monto)} a ${para} (descuenta deuda).`;
    } else {
      els.movementPreview.textContent = `${de} queda debiendo ${formatCLP(monto)} a ${para}.`;
    }
  }

  function openNewMovementModal(preset = null) {
    state.editingId = null;
    state.editingOriginalTipo = null;
    els.modalMovementTitle.textContent = preset?.title || 'Nuevo movimiento';
    els.btnSubmitMovement.textContent = 'Guardar movimiento';
    els.btnDeleteMovement.classList.add('hidden');
    els.deleteConfirmBox.classList.add('hidden');

    // Mostrar pestaña cuota mensual al crear
    const cuotaTab = els.movementTabs.querySelector('[data-tab="cuota"]');
    cuotaTab.classList.remove('hidden');

    // Valores iniciales estándar
    els.selectDe.value = preset?.de || PALEMA;
    els.selectPara.value = preset?.para || ENYEL;
    ensureDistinctEntities('de');
    els.inputMonto.value = preset?.monto ? formatNumberInputString(preset.monto) : '';
    els.inputAsunto.value = preset?.asunto || '';
    els.inputFecha.value = preset?.fecha || getTodayISO();
    els.inputNotas.value = preset?.notas || '';

    // Valores iniciales cuota mensual
    const ym = getCurrentYearMonth();
    els.cuotaMonth.value = ym;
    els.inputCuotaTotal.value = '';
    els.inputCuotaEnyel.value = '';
    els.inputCuotaPalema.value = '';
    els.inputCuotaAsunto.value = `Cuota mensual ${formatYearMonthLabel(ym)}`;
    els.inputCuotaFecha.value = getTodayISO();
    els.inputCuotaNotas.value = '';

    setActiveTab(preset?.tab || 'deuda');
    els.modalMovement.classList.remove('hidden');
  }

  function openEditMovementModal(id) {
    const item = state.movimientos.find((m) => m.id === id);
    if (!item) return;

    state.editingId = item.id;
    state.editingOriginalTipo = item.tipo;
    els.modalMovementTitle.textContent = 'Editar movimiento';
    els.btnSubmitMovement.textContent = 'Guardar cambios';
    els.btnDeleteMovement.classList.remove('hidden');
    els.deleteConfirmBox.classList.add('hidden');

    // En modo edición ocultamos la pestaña de creación doble de cuota
    const cuotaTab = els.movementTabs.querySelector('[data-tab="cuota"]');
    cuotaTab.classList.add('hidden');

    els.selectDe.value = item.de || ENYEL;
    els.selectPara.value = item.para || PALEMA;
    els.inputMonto.value = formatNumberInputString(item.monto);
    els.inputAsunto.value = item.asunto || '';
    els.inputFecha.value = item.fecha || getTodayISO();
    els.inputNotas.value = item.notas || '';

    const tabToSelect = item.tipo === 'pago' ? 'pago' : 'deuda';
    setActiveTab(tabToSelect);
    els.modalMovement.classList.remove('hidden');
  }

  function closeMovementModal() {
    els.modalMovement.classList.add('hidden');
    els.deleteConfirmBox.classList.add('hidden');
  }

  async function handleMovementSubmit(event) {
    event.preventDefault();

    if (state.activeTab === 'cuota' && !state.editingId) {
      const mEnyel = parseAmountInput(els.inputCuotaEnyel.value);
      const mPalema = parseAmountInput(els.inputCuotaPalema.value);
      if (mEnyel <= 0 && mPalema <= 0) {
        showToast('Ingresa al menos un monto mayor a $0 para Enyel o Palema.', true);
        return;
      }

      const asunto = els.inputCuotaAsunto.value.trim() || `Cuota mensual ${formatYearMonthLabel(els.cuotaMonth.value)}`;
      const fecha = els.inputCuotaFecha.value || getTodayISO();
      const notas = els.inputCuotaNotas.value.trim();
      const nowIso = new Date().toISOString();

      const items = [];
      if (mEnyel > 0) {
        items.push({
          id: generateId(),
          fecha,
          tipo: 'cuota',
          de: ENYEL,
          para: AZUL,
          monto: mEnyel,
          asunto,
          notas,
          creadoEn: nowIso
        });
      }
      if (mPalema > 0) {
        items.push({
          id: generateId(),
          fecha,
          tipo: 'cuota',
          de: PALEMA,
          para: AZUL,
          monto: mPalema,
          asunto,
          notas,
          creadoEn: nowIso
        });
      }

      els.btnSubmitMovement.disabled = true;
      const ok = await sendMutation({ action: 'add', items });
      els.btnSubmitMovement.disabled = false;
      if (ok) {
        closeMovementModal();
        showToast(items.length === 2 ? 'Cuotas de ambos registradas ✨' : 'Cuota registrada ✨');
      }
      return;
    }

    const de = els.selectDe.value;
    const para = els.selectPara.value;
    if (de === para) {
      showToast('El origen y el destino no pueden ser la misma cuenta.', true);
      return;
    }

    const monto = parseAmountInput(els.inputMonto.value);
    if (monto <= 0) {
      showToast('Ingresa un monto mayor a $0.', true);
      els.inputMonto.focus();
      return;
    }

    const asunto = els.inputAsunto.value.trim();
    if (!asunto) {
      showToast('Escribe un asunto corto para el movimiento.', true);
      els.inputAsunto.focus();
      return;
    }

    const fecha = els.inputFecha.value || getTodayISO();
    const notas = els.inputNotas.value.trim();

    let tipo = state.activeTab;
    if (state.editingId && state.editingOriginalTipo === 'cuota' && state.activeTab === 'deuda') {
      tipo = 'cuota';
    }

    els.btnSubmitMovement.disabled = true;
    let ok = false;
    if (state.editingId) {
      ok = await sendMutation({
        action: 'update',
        item: { id: state.editingId, fecha, tipo, de, para, monto, asunto, notas }
      });
    } else {
      ok = await sendMutation({
        action: 'add',
        items: [{
          id: generateId(),
          fecha,
          tipo,
          de,
          para,
          monto,
          asunto,
          notas,
          creadoEn: new Date().toISOString()
        }]
      });
    }
    els.btnSubmitMovement.disabled = false;

    if (ok) {
      closeMovementModal();
      showToast(state.editingId ? 'Movimiento actualizado ✓' : 'Movimiento guardado ✨');
    }
  }

  async function handleConfirmDelete() {
    if (!state.editingId) return;
    els.btnConfirmDelete.disabled = true;
    const ok = await sendMutation({ action: 'delete', id: state.editingId });
    els.btnConfirmDelete.disabled = false;
    if (ok) {
      closeMovementModal();
      showToast('Movimiento eliminado');
    }
  }

  // --- Saldo Azul Modal ---
  function openAzulModal() {
    els.inputAzulMonto.value = state.saldoAzul ? formatNumberInputString(state.saldoAzul.monto) : '';
    els.inputAzulNota.value = '';
    els.modalAzul.classList.remove('hidden');
  }

  function closeAzulModal() {
    els.modalAzul.classList.add('hidden');
  }

  async function handleAzulSubmit(event) {
    event.preventDefault();
    const rawStr = els.inputAzulMonto.value.trim();
    if (!rawStr) {
      showToast('Ingresa el monto actual de Azul.', true);
      els.inputAzulMonto.focus();
      return;
    }
    const monto = parseAmountInput(rawStr);
    const nota = els.inputAzulNota.value.trim();

    els.btnSubmitAzul.disabled = true;
    const ok = await sendMutation({
      action: 'updateSaldoAzul',
      monto,
      nota,
      fecha: new Date().toISOString()
    });
    els.btnSubmitAzul.disabled = false;
    if (ok) {
      closeAzulModal();
      showToast('Saldo de Azul actualizado 💙');
    }
  }

  // --- Event Listeners ---
  function bindEvents() {
    els.btnSync.addEventListener('click', () => {
      if (IS_DEMO) {
        renderAll();
        showToast('Modo Demo actualizado');
      } else {
        fetchInitialData().then(() => showToast('Sincronizado con Google Sheets ✓'));
      }
    });

    els.btnInfo.addEventListener('click', () => els.modalInfo.classList.remove('hidden'));
    els.btnOpenInfoBanner.addEventListener('click', () => els.modalInfo.classList.remove('hidden'));
    els.btnCloseInfo.addEventListener('click', () => els.modalInfo.classList.add('hidden'));

    els.btnUpdateAzul.addEventListener('click', openAzulModal);
    els.btnCloseAzul.addEventListener('click', closeAzulModal);
    els.formAzul.addEventListener('submit', handleAzulSubmit);

    els.btnToggleAzulHistory.addEventListener('click', () => {
      const expanded = els.btnToggleAzulHistory.getAttribute('aria-expanded') === 'true';
      els.btnToggleAzulHistory.setAttribute('aria-expanded', String(!expanded));
      els.azulHistoryPanel.classList.toggle('hidden', expanded);
    });

    // Saldar buttons (delegated)
    els.balancesList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-settle-de]');
      if (!btn) return;
      openNewMovementModal({
        tab: 'pago',
        title: 'Saldar cuenta',
        de: btn.dataset.settleDe,
        para: btn.dataset.settlePara,
        monto: Number(btn.dataset.settleMonto),
        asunto: 'Saldar cuenta'
      });
    });

    // Month filter controls
    els.btnPrevMonth.addEventListener('click', () => {
      state.filterMonth = shiftYearMonth(state.filterMonth, -1);
      renderMonthControls();
      renderMovements();
    });
    els.btnNextMonth.addEventListener('click', () => {
      state.filterMonth = shiftYearMonth(state.filterMonth, 1);
      renderMonthControls();
      renderMovements();
    });
    els.btnAllMonths.addEventListener('click', () => {
      state.filterAllMonths = !state.filterAllMonths;
      renderMonthControls();
      renderMovements();
    });

    // Relationship filter pills
    document.querySelectorAll('.filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        state.filterPair = pill.dataset.pairFilter;
        renderMovements();
      });
    });

    // Edit movement (delegated)
    els.movementsList.addEventListener('click', (e) => {
      const card = e.target.closest('[data-edit-id]');
      if (!card) return;
      openEditMovementModal(card.dataset.editId);
    });

    // New movement modal
    els.btnNewMovement.addEventListener('click', () => openNewMovementModal());
    els.btnCloseMovement.addEventListener('click', closeMovementModal);

    els.movementTabs.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('.segmented-tab');
      if (!tabBtn) return;
      setActiveTab(tabBtn.dataset.tab);
    });

    els.selectDe.addEventListener('change', () => ensureDistinctEntities('de'));
    els.selectPara.addEventListener('change', () => ensureDistinctEntities('para'));
    els.btnSwapEntities.addEventListener('click', () => {
      const tmp = els.selectDe.value;
      els.selectDe.value = els.selectPara.value;
      els.selectPara.value = tmp;
      updatePreviews();
    });

    attachAmountFormatter(els.inputMonto, updatePreviews);
    attachAmountFormatter(els.inputCuotaTotal);
    attachAmountFormatter(els.inputCuotaEnyel, updatePreviews);
    attachAmountFormatter(els.inputCuotaPalema, updatePreviews);
    attachAmountFormatter(els.inputAzulMonto);

    els.btnHalfMonto.addEventListener('click', () => {
      const current = parseAmountInput(els.inputMonto.value);
      if (current <= 0) {
        showToast('Ingresa primero un monto para dividir en 2.');
        return;
      }
      const half = Math.round(current / 2);
      els.inputMonto.value = formatNumberInputString(half);
      updatePreviews();
      showToast(`Dividido en 2: ${formatCLP(half)}`);
    });

    els.btnSplitCuota.addEventListener('click', () => {
      const total = parseAmountInput(els.inputCuotaTotal.value);
      if (total <= 0) {
        showToast('Escribe el monto total para dividir 50/50.');
        return;
      }
      const half = Math.round(total / 2);
      els.inputCuotaEnyel.value = formatNumberInputString(half);
      els.inputCuotaPalema.value = formatNumberInputString(total - half);
      updatePreviews();
    });

    els.cuotaMonth.addEventListener('change', () => {
      const label = formatYearMonthLabel(els.cuotaMonth.value);
      if (!els.inputCuotaAsunto.value || els.inputCuotaAsunto.value.startsWith('Cuota mensual')) {
        els.inputCuotaAsunto.value = `Cuota mensual ${label}`;
      }
    });

    els.formMovement.addEventListener('submit', handleMovementSubmit);

    els.btnDeleteMovement.addEventListener('click', () => {
      els.deleteConfirmBox.classList.remove('hidden');
    });
    els.btnCancelDelete.addEventListener('click', () => {
      els.deleteConfirmBox.classList.add('hidden');
    });
    els.btnConfirmDelete.addEventListener('click', handleConfirmDelete);

    // Close modals clicking backdrop
    [els.modalMovement, els.modalAzul, els.modalInfo].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.add('hidden');
      });
    });

    // Demo controls
    els.btnDemoSeed.addEventListener('click', () => {
      const seed = createDemoSeedData();
      saveDemoData(seed);
      applyRemoteState(seed);
      els.modalInfo.classList.add('hidden');
      showToast('Datos de ejemplo restaurados ✨');
    });

    els.btnDemoClear.addEventListener('click', () => {
      const empty = { movimientos: [], saldoAzul: null, historialSaldoAzul: [] };
      saveDemoData(empty);
      applyRemoteState(empty);
      els.modalInfo.classList.add('hidden');
      showToast('Todo quedó en cero');
    });

    // PWA Install prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      els.pwaInstallBox.classList.remove('hidden');
    });

    els.btnPwaInstall.addEventListener('click', async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      const choice = await state.deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        els.pwaInstallBox.classList.add('hidden');
        showToast('¡CapiCuentas instalada! 🐾');
      }
      state.deferredInstallPrompt = null;
    });
  }

  // --- Service Worker ---
  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  // --- Init ---
  localStorage.removeItem('capicuentas_theme_v1');
  document.documentElement.removeAttribute('data-theme');
  bindEvents();
  registerServiceWorker();
  fetchInitialData();
})();
