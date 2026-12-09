/**
 * Configuración de CapiCuentas
 *
 * Pega entre las comillas de APPS_SCRIPT_URL la URL de tu aplicación web
 * desplegada en Google Apps Script (termina en /exec).
 *
 * Si APPS_SCRIPT_URL se deja vacío (''), la app inicia automáticamente en
 * "Modo Demo" guardando los datos en este navegador para que puedas probarla.
 */
window.CAPICUENTAS_CONFIG = {
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbxyU1N4TW9LHqgZL5IQapjvgNeoJKXP1ct8VbRtJRvkLcL0q_X4WtJr3TOA7hEg0NUN/exec',
  ENTITIES: {
    ENYEL: 'Enyel',
    PALEMA: 'Palema',
    AZUL: 'Azul'
  },
  CURRENCY_SYMBOL: '$',
  LOCALE: 'es-CL'
};
