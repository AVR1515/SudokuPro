# SudokuPro

Sudoku **gratis, sin anuncios y sin límites**. Mapas ilimitados generados en tu propio dispositivo, sin servidor y sin cuentas. Es una **PWA**: se instala en móvil, tableta o laptop y funciona sin conexión.

**Jugar ahora:** https://avr1515.github.io/SudokuPro/

![Juego en tableta](docs/screenshots/03-juego-tablet-pista.png)

> Estado: **v1.0 cerrada**. Todas las fases del [ROADMAP](ROADMAP.md) están completas. Para continuar el desarrollo lee [`CLAUDE.md`](CLAUDE.md) y [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

## Qué incluye
- **Mapas ilimitados** con solución única garantizada: se generan en milisegundos (máx. ~45 ms) y nunca se repiten.
- **3 variantes**: Clásico 9×9, Diagonal y Mini 6×6.
- **5 niveles** (Fácil → Maestro) que se **desbloquean ganando 3 partidas** en el nivel anterior. Al abrir la app por primera vez eliges *Soy nuevo* o *Ya he jugado* (**prueba de nivel** adaptativa de hasta 4 rondas).
- **4 modos**: Normal, Contrarreloj, Sin errores y Maratón de 5. Más: reto diario con calendario, entrenar técnicas, importar puzzles y compartir por enlace.
- **Pistas que enseñan**: Único candidato, Único lugar, Pareja desnuda, Apuntador, Línea–caja, Pareja oculta y X-Wing, con la explicación y las celdas resaltadas.
- **Estadísticas** con gráficas, 23 logros, metas semanales, racha, repetición de las últimas 10 victorias y copia de seguridad (código o archivo `.json`).
- **Diseño** para móvil y tableta, vertical y horizontal; 6 paletas, modo oscuro, números grandes, alto contraste y modo daltónico; animaciones al completar filas, columnas, cajas y el juego (respeta «reducir movimiento»); sonido y vibración opcionales.

## Instalar
1. Abre la URL en el navegador.
2. **iPhone/iPad** (Safari): Compartir → *Añadir a pantalla de inicio*. **Android/Chrome/Edge**: icono *Instalar*.
3. Tus datos viven en el dispositivo. Antes de borrar la app exporta tu progreso en *Yo → Ajustes → Copiar código* (en iOS la app instalada y Safari guardan datos por separado).

## Publicar tu propia copia
*Settings → Pages → Deploy from a branch → `main` / `(root)`*. No hay build: son archivos estáticos (`.nojekyll` incluido).

## Desarrollo local
```bash
python3 -m http.server 8000    # abre http://localhost:8000
node tools/test-generator.js   # solución única y niveles por variante
node tools/test-hints.js       # las pistas nunca contradicen la solución
NODE_PATH=$(npm root -g) node tools/e2e.js          # extremo a extremo (Playwright + Chromium)
NODE_PATH=$(npm root -g) node tools/screenshots.js  # regenera docs/screenshots
```
HTML + CSS + JavaScript puro, **sin dependencias ni paso de compilación**. Playwright solo se usa para probar.

## Estructura
| Ruta | Qué es |
|---|---|
| `index.html`, `css/style.css` | Interfaz y estilos (temas por variables CSS) |
| `js/generator.js` | Motor genérico: solucionador, generador, dificultad y variantes |
| `js/hints.js` | Técnicas de pista y práctica |
| `js/stats.js` | Estadísticas, gráficas SVG, logros y metas |
| `js/sound.js` | Sonidos y música (WebAudio, sin archivos) |
| `js/app.js` | Pantallas, partidas, modos, progresión, ajustes y copia de seguridad |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA y funcionamiento sin conexión |
| `tools/` | Pruebas automáticas, generador de capturas e iconos |
| `docs/` | Arquitectura y capturas de cada fase |
| `ROADMAP.md`, `CHANGELOG.md`, `CLAUDE.md` | Plan, historial y guía para retomar el proyecto |

## Privacidad
Todo se guarda en `localStorage` del navegador. Sin cuentas, sin analítica, sin anuncios, sin peticiones a terceros.
