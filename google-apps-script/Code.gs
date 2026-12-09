/**
 * CapiCuentas — Backend en Google Apps Script para Google Sheets
 *
 * Instrucciones rápidas:
 * 1. Crea una hoja de cálculo en Google Sheets (ej: "CapiCuentas").
 * 2. Ve a Extensiones -> Apps Script, borra el código inicial y pega este archivo completo.
 * 3. Guarda (Ctrl+S) y haz clic en Implementar -> Nueva implementación -> Aplicación web.
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier persona
 * 4. Copia la URL de la aplicación web (/exec) y pégala en config.js -> APPS_SCRIPT_URL.
 */

const SHEET_MOVIMIENTOS = 'Movimientos';
const SHEET_SALDO_AZUL = 'Saldo_Azul';

const MOV_HEADERS = ['ID', 'Fecha', 'Tipo', 'De', 'Para', 'Monto', 'Asunto', 'Notas', 'CreadoEn'];
const SALDO_HEADERS = ['Fecha', 'Monto', 'Nota'];

function ensureSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let movSheet = ss.getSheetByName(SHEET_MOVIMIENTOS);
  if (!movSheet) {
    movSheet = ss.insertSheet(SHEET_MOVIMIENTOS);
  }
  if (movSheet.getLastRow() === 0) {
    movSheet.getRange(1, 1, 1, MOV_HEADERS.length).setValues([MOV_HEADERS]);
    const headerRange = movSheet.getRange(1, 1, 1, MOV_HEADERS.length);
    headerRange
      .setBackground('#CCFBF1')
      .setFontColor('#134E4A')
      .setFontWeight('bold');
    movSheet.setFrozenRows(1);
  }
  // Asegurar formatos de fecha (texto plano @) y monto ($#,##0)
  const maxMovRows = Math.max(movSheet.getMaxRows(), 200);
  movSheet.getRange(2, 2, maxMovRows - 1, 1).setNumberFormat('@');
  movSheet.getRange(2, 6, maxMovRows - 1, 1).setNumberFormat('$#,##0');

  let saldoSheet = ss.getSheetByName(SHEET_SALDO_AZUL);
  if (!saldoSheet) {
    saldoSheet = ss.insertSheet(SHEET_SALDO_AZUL);
  }
  if (saldoSheet.getLastRow() === 0) {
    saldoSheet.getRange(1, 1, 1, SALDO_HEADERS.length).setValues([SALDO_HEADERS]);
    const saldoHeaderRange = saldoSheet.getRange(1, 1, 1, SALDO_HEADERS.length);
    saldoHeaderRange
      .setBackground('#FCE7F3')
      .setFontColor('#831843')
      .setFontWeight('bold');
    saldoSheet.setFrozenRows(1);
  }
  const maxSaldoRows = Math.max(saldoSheet.getMaxRows(), 200);
  saldoSheet.getRange(2, 1, maxSaldoRows - 1, 1).setNumberFormat('@');
  saldoSheet.getRange(2, 2, maxSaldoRows - 1, 1).setNumberFormat('$#,##0');

  return { ss, movSheet, saldoSheet };
}

function formatDateCell_(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  const str = String(val === null || val === undefined ? '' : val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  return str;
}

function formatTimestampCell_(val) {
  if (val instanceof Date) {
    return val.toISOString();
  }
  return String(val === null || val === undefined ? '' : val).trim();
}

function getAllData_() {
  const { movSheet, saldoSheet } = ensureSheets_();

  const movLastRow = movSheet.getLastRow();
  const movimientos = [];
  if (movLastRow > 1) {
    const rows = movSheet.getRange(2, 1, movLastRow - 1, MOV_HEADERS.length).getValues();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const id = String(r[0] || '').trim();
      if (!id) continue;
      movimientos.push({
        id: id,
        fecha: formatDateCell_(r[1]),
        tipo: String(r[2] || '').trim(),
        de: String(r[3] || '').trim(),
        para: String(r[4] || '').trim(),
        monto: Math.round(Number(r[5]) || 0),
        asunto: String(r[6] || ''),
        notas: String(r[7] || ''),
        creadoEn: formatTimestampCell_(r[8])
      });
    }
  }

  const saldoLastRow = saldoSheet.getLastRow();
  const historialSaldoAzul = [];
  if (saldoLastRow > 1) {
    const sRows = saldoSheet.getRange(2, 1, saldoLastRow - 1, SALDO_HEADERS.length).getValues();
    for (let i = sRows.length - 1; i >= 0; i--) {
      const r = sRows[i];
      if (r[0] === '' && r[1] === '') continue;
      historialSaldoAzul.push({
        fecha: formatTimestampCell_(r[0]),
        monto: Math.round(Number(r[1]) || 0),
        nota: String(r[2] || '')
      });
    }
  }

  const saldoAzul = historialSaldoAzul.length > 0 ? historialSaldoAzul[0] : null;

  return {
    movimientos: movimientos,
    saldoAzul: saldoAzul,
    historialSaldoAzul: historialSaldoAzul.slice(0, 20)
  };
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'getAll';
    if (action === 'getAll') {
      const data = getAllData_();
      return jsonResponse_({ ok: true, ...data });
    }
    return jsonResponse_({ ok: false, error: 'Acción GET no reconocida: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || '');
    const { movSheet, saldoSheet } = ensureSheets_();

    if (action === 'add') {
      const items = Array.isArray(body.items) ? body.items : (body.item ? [body.item] : []);
      if (items.length === 0) {
        return jsonResponse_({ ok: false, error: 'No se recibieron movimientos para agregar.' });
      }
      const nowIso = new Date().toISOString();
      const rowsToAppend = items.map(function (item) {
        const id = String(item.id || Utilities.getUuid());
        const fecha = formatDateCell_(item.fecha) || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
        const tipo = String(item.tipo || 'deuda').trim();
        const de = String(item.de || '').trim();
        const para = String(item.para || '').trim();
        const monto = Math.round(Number(item.monto) || 0);
        const asunto = String(item.asunto || '').trim();
        const notas = String(item.notas || '').trim();
        const creadoEn = String(item.creadoEn || nowIso);
        return [id, fecha, tipo, de, para, monto, asunto, notas, creadoEn];
      });

      const startRow = movSheet.getLastRow() + 1;
      const range = movSheet.getRange(startRow, 1, rowsToAppend.length, MOV_HEADERS.length);
      // Asegurar que Fecha sea texto plano antes de escribir
      movSheet.getRange(startRow, 2, rowsToAppend.length, 1).setNumberFormat('@');
      movSheet.getRange(startRow, 6, rowsToAppend.length, 1).setNumberFormat('$#,##0');
      range.setValues(rowsToAppend);

      return jsonResponse_({ ok: true, ...getAllData_() });
    }

    if (action === 'update') {
      const item = body.item || {};
      const targetId = String(item.id || body.id || '').trim();
      if (!targetId) {
        return jsonResponse_({ ok: false, error: 'Falta el ID del movimiento a actualizar.' });
      }
      const lastRow = movSheet.getLastRow();
      if (lastRow <= 1) {
        return jsonResponse_({ ok: false, error: 'Movimiento no encontrado.' });
      }
      const ids = movSheet.getRange(2, 1, lastRow - 1, 1).getValues();
      let foundRow = -1;
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]).trim() === targetId) {
          foundRow = i + 2;
          break;
        }
      }
      if (foundRow === -1) {
        return jsonResponse_({ ok: false, error: 'No se encontró el movimiento con ID ' + targetId });
      }
      const existingCreated = formatTimestampCell_(movSheet.getRange(foundRow, 9).getValue());
      movSheet.getRange(foundRow, 2).setNumberFormat('@');
      movSheet.getRange(foundRow, 6).setNumberFormat('$#,##0');
      movSheet.getRange(foundRow, 1, 1, MOV_HEADERS.length).setValues([[
        targetId,
        formatDateCell_(item.fecha),
        String(item.tipo || 'deuda').trim(),
        String(item.de || '').trim(),
        String(item.para || '').trim(),
        Math.round(Number(item.monto) || 0),
        String(item.asunto || '').trim(),
        String(item.notas || '').trim(),
        String(item.creadoEn || existingCreated || new Date().toISOString())
      ]]);

      return jsonResponse_({ ok: true, ...getAllData_() });
    }

    if (action === 'delete') {
      const targetId = String(body.id || '').trim();
      if (!targetId) {
        return jsonResponse_({ ok: false, error: 'Falta el ID del movimiento a eliminar.' });
      }
      const lastRow = movSheet.getLastRow();
      if (lastRow > 1) {
        const ids = movSheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]).trim() === targetId) {
            movSheet.deleteRow(i + 2);
            return jsonResponse_({ ok: true, ...getAllData_() });
          }
        }
      }
      return jsonResponse_({ ok: false, error: 'No se encontró el movimiento a eliminar.' });
    }

    if (action === 'updateSaldoAzul') {
      const monto = Math.round(Number(body.monto) || 0);
      const nota = String(body.nota || '').trim();
      const fechaIso = String(body.fecha || new Date().toISOString());
      const startRow = saldoSheet.getLastRow() + 1;
      saldoSheet.getRange(startRow, 1).setNumberFormat('@');
      saldoSheet.getRange(startRow, 2).setNumberFormat('$#,##0');
      saldoSheet.getRange(startRow, 1, 1, SALDO_HEADERS.length).setValues([[fechaIso, monto, nota]]);

      return jsonResponse_({ ok: true, ...getAllData_() });
    }

    return jsonResponse_({ ok: false, error: 'Acción POST no reconocida: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}
