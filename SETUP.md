# Guía paso a paso para conectar CapiCuentas con Google Sheets y GitHub Pages

Esta guía te toma unos 5 a 10 minutos. Mientras tanto, la app ya funciona en **Modo Demo** si la abres tal cual.

---

## Parte 1: Preparar la base de datos en Google Sheets

1. Entra a [Google Sheets](https://sheets.google.com) con tu cuenta de Google y crea una **Hoja de cálculo en blanco**.
2. Ponle un nombre fácil de recordar, por ejemplo: **`CapiCuentas`**.
3. En el menú superior ve a **Extensiones → Apps Script**.
4. Se abrirá una pestaña con un archivo llamado `Código.gs` (o `Code.gs`). **Borra todo** el texto que trae por defecto.
5. Abre el archivo `google-apps-script/Code.gs` de esta carpeta, copia **todo su contenido** y pégalo en el editor de Apps Script.
6. Presiona **Guardar** (ícono del disquete o `Ctrl + S`).

---

## Parte 2: Publicar el script como API web

1. Arriba a la derecha en Apps Script, haz clic en **Implementar → Nueva implementación**.
2. Haz clic en el ícono de engranaje ⚙️ junto a "Seleccionar tipo" y elige **Aplicación web**.
3. Configura los campos así:
   - **Descripción:** `CapiCuentas API`
   - **Ejecutar como:** **Yo** *(tu correo de Google)*
   - **Quién tiene acceso:** **Cualquier persona**
4. Haz clic en **Implementar**.
5. Google te pedirá autorizar permisos la primera vez:
   - Elige tu cuenta de Google.
   - Si aparece *"Google no verificó esta app"*, haz clic en **Configuración avanzada → Ir a ... (no seguro)** y luego en **Permitir** *(el script es tuyo y solo accede a esa planilla)*.
6. Al finalizar verás una **URL de la aplicación web** que termina en `/exec`. **Cópiala**.

> 💡 No necesitas crear las pestañas `Movimientos` ni `Saldo_Azul` a mano: la primera vez que abras la app conectada, el script las crea automáticamente con sus colores y formatos.

---

## Parte 3: Conectar la app (`config.js`)

1. Abre el archivo `config.js` en esta carpeta (o edítalo directamente en GitHub más abajo).
2. Pega tu URL entre las comillas de `APPS_SCRIPT_URL`:

```js
APPS_SCRIPT_URL: 'https://script.google.com/macros/s/TU_CODIGO_LARGO/exec',
```

3. Guarda el archivo.

---

## Parte 4: Subir a GitHub y activar GitHub Pages

1. Entra a [GitHub](https://github.com) y crea un repositorio nuevo (por ejemplo, `capicuentas`).
   - Nota: para usar GitHub Pages gratis con cuentas Free, el repositorio suele ser **Público** (o Privado si tienes GitHub Pro).
2. Sube todos los archivos de esta carpeta al repositorio (puedes usar **"Add file → Upload files"** en la web de GitHub o `git push` desde tu computador).
   - Tip: si prefieres subir todo primero y pegar la URL después, puedes editar `config.js` directamente desde la web de GitHub con el ícono del lápiz ✏️.
3. En tu repositorio de GitHub ve a **Settings → Pages**.
4. En **Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` (o `master`) y carpeta **`/ (root)`** → clic en **Save**.
5. Espera 1 o 2 minutos y recarga esa página: arriba aparecerá el link de tu app (algo como `https://tu-usuario.github.io/capicuentas/`).

---

## Parte 5: Dejar acceso directo en ambos celulares (PWA)

Envíale ese link de GitHub Pages a Palema y ábranlo en sus celulares:

- **En Android (Chrome):**
  1. Abre el link de GitHub Pages.
  2. Toca el menú **⋮** (arriba a la derecha) → **"Agregar a la pantalla principal"** o **"Instalar aplicación"**.
  3. ¡Listo! Quedará el ícono de **CapiCuentas** en su pantalla de inicio.

- **En iPhone (Safari):**
  1. Abre el link en **Safari** (es importante que sea Safari, no Chrome).
  2. Toca el botón **Compartir** (el cuadrado con la flecha hacia arriba ↑).
  3. Baja y toca **"Agregar a inicio"**.
  4. Confirma con **"Agregar"**.

---

## Nota sobre privacidad y respaldos

- Como elegiste entrar directo sin contraseña ni login, **cualquier persona que tenga el link de la app o la URL del Apps Script podría ver o editar los movimientos**. Guarden el link solo entre ustedes dos y no lo publiquen en redes.
- Si en algún momento quieres revisar el historial crudo, exportar a Excel o hacer un respaldo, solo abre tu hoja **`CapiCuentas`** en Google Drive: cada movimiento y cada actualización del saldo de Azul queda registrada ahí al instante. También puedes hacer clic derecho en la hoja → **Archivo → Hacer una copia** cuando quieras respaldar.
