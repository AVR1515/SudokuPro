# SudokuPro – guía para retomar el proyecto

Sudoku PWA sin anuncios, publicada en https://avr1515.github.io/SudokuPro/ (GitHub Pages desde `main`). **Estado: v1.0 cerrada.** Idioma de la interfaz y de la comunicación con el usuario: **español**.

Antes de tocar nada lee `docs/ARQUITECTURA.md` (módulos, modelo de datos, convenciones y trampas conocidas) y `ROADMAP.md` (ideas pendientes).

## Reglas del proyecto
- **Sin build ni dependencias**: HTML + CSS + JS puro. No añadas frameworks ni empaquetadores.
- **Sin servidor**: todo local (`localStorage`). El usuario descartó ranking, duelos, sincronización y push.
- **Marca original**: nombre «SudokuPro» y colores propios; no copiar la marca de sudoku.com.
- **Privacidad**: nada de datos personales en el repo ni en peticiones externas.
- Flujo que pidió el usuario: por cada cambio, **capturas de pantalla** (`tools/screenshots.js` o scripts con Playwright) enviadas al usuario y **push a `main`**. Además se empuja a la rama de la sesión si existe. No crear PR salvo que lo pida.
- Mensajes de commit en español, terminados con las líneas de atribución que indique la sesión.

## Antes de cada entrega (checklist)
1. `node tools/test-generator.js && node tools/test-hints.js`
2. `NODE_PATH=$(npm root -g) node tools/e2e.js` → debe terminar sin `FALLA` y con `Errores JS: []` (tarda ~2 min).
3. **Subir la versión de `sw.js`** (`VERSION = 'sudokupro-vN'`) si cambió cualquier archivo servido; si no, los teléfonos siguen mostrando la versión vieja.
4. Revisar con capturas en móvil (390×844), móvil horizontal (844×390), tableta (1180×820) y tema oscuro.
5. Actualizar `ROADMAP.md` / `CHANGELOG.md`, commit y push.

## Dónde está cada cosa
`js/generator.js` (motor) · `js/hints.js` (técnicas) · `js/stats.js` (stats/logros/gráficas) · `js/sound.js` · `js/app.js` (todo lo demás) · `css/style.css` (un solo archivo; los bloques más recientes están al final y sobrescriben a los anteriores) · `sw.js` (PWA).
