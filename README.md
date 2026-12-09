# CapiCuentas 🐾💙💗

App web instalable (**PWA**) diseñada para **Enyel** y **Palema**, para llevar de forma simple y linda las cuentas entre ambos y los aportes a la cuenta común **Azul**.

## Qué incluye

- **Saldo de Azul**: apartado dedicado para registrar y consultar manualmente el saldo disponible en Azul (con fecha/hora, nota e historial reciente).
- **3 balances claros y separados**:
  - `Enyel ↔ Palema`
  - `Enyel ↔ Azul`
  - `Palema ↔ Azul`
  Con compensación automática dentro de cada par y botón **`Saldar`** en 1 toque.
- **Formulario flexible**:
  - **Deuda / Cargo** (con botón rápido **`÷2`** para dividir un gasto por la mitad).
  - **Abono / Pago** (para transferencias o depósitos).
  - **Cuota mensual** (carga el aporte mensual variable de Enyel y/o Palema hacia Azul en un paso, con divisor `50/50` opcional).
- **Historial y edición**: filtros por mes y por relación, más edición y borrado al tocar cualquier movimiento.
- **Modo Demo automático**: si `APPS_SCRIPT_URL` en `config.js` está vacío, funciona al instante con datos de ejemplo en el navegador.

## Cómo conectarla a Google Sheets y subirla a GitHub Pages

Sigue los pasos detallados en [SETUP.md](./SETUP.md).
