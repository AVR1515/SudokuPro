# Arquitectura de SudokuPro

## Visión general
Aplicación de una sola página, sin build. `index.html` carga en orden `generator.js`, `hints.js`, `sound.js`, `stats.js`, `app.js`. Cada módulo expone un objeto global (`SudokuGen`, `SudokuHints`, `SudokuSound`, `SudokuStats`). `app.js` es una IIFE con el estado y la interfaz. Para pruebas expone `window.__sudoku = { G, S, startGame, input, render, startPractice, win, openReplay, hint, applyHint, startImported, welcome, placementIntro, startPlacement }`.

## Motor (`js/generator.js`)
- `SudokuGen.engine(variante)` devuelve `{ n, N, units, unitsOf, peers, ROW, COL, BOX, solve, logicLevel, generate, ... }`. Variantes: `classic` (9×9), `diagonal` (añade 2 diagonales como unidades), `mini` (6×6, cajas 2×3).
- Todo es genérico sobre `units` (`{type:'row'|'col'|'box'|'diag', cells}`): para añadir una variante basta con definir sus unidades.
- `solve(v, límite)` hace backtracking con heurística MRV y cuenta soluciones (se usa para garantizar **solución única**).
- `generate(nivel, rng, tope)` crea una solución, quita pistas simétricamente manteniendo la unicidad y clasifica con `logicLevel` (0 = solo *naked singles*, 1 = + *hidden singles*, 2 = requiere más). Devuelve `{ puzzle, solution }`.
- `makeRng(semilla)` da un PRNG reproducible (reto diario = semilla de la fecha).
- Niveles: `LEVELS`/`DIFFS` = easy, medium, hard, expert, master.

## Pistas (`js/hints.js`)
`find(e, v, elim)` busca la técnica más simple aplicable y devuelve `{tech, cells, rel, elim, place, text}`; `apply` la ejecuta. Técnicas: naked-single, hidden-single, naked-pair, pointing, claiming, hidden-pair, xwing. `candidates` calcula candidatos con las eliminaciones guardadas en `G.elim`. `stateWhereTechAppears` fabrica estados para el modo práctica.

## Estado y datos
Todo en `localStorage`, clave **`sudokupro.v1`**, objeto `S` (ver `defaults()` y `normalize()` en `app.js`, que migra datos viejos):
```
settings{unlockAll,hlUnits,hlSame,showErr,autoNotes,limit,unlimitedHints,timer,quick,sound,vibrate,music,
         themeMode,palette,bigDigits,hc,cb}
onboarded, baseLevel          // bienvenida y nivel base de la prueba (índice en DIFFS)
history[]                     // {d,ts,diff,variant,mode,t,mist,hints,score,daily,imp,res:'W'|'L'}
daily{}, best, wins, streak{last,n,best}, game, prefs{variant,mode}
errs{}, tech{}, ach{}, marathons, marathonBest, practiceDone, replays[]
```
`G` es la partida actual (`v` valores, `p` pistas fijas, `s` solución, `n` notas en bitmask, `elim`, `mist`, `score`, `t`, `mode`, `placement`, `marathon`…). Se guarda en `S.game`. Regla: tras cambiar `S` llama a `save()`.
Copia de seguridad: `packData`/`unpackData` (`SP1:` + gzip base64) o archivo JSON.

## Interfaz (`js/app.js`)
- Pantallas `#home`, `#game`, `#daily`, `#me` y barra `#tabs`; `show(nombre)` alterna y lanza la animación de entrada.
- Hojas: `openSheet(html, lock, full)` / `openPage(html, lock)` (pantalla completa) / `closeSheet()` (cierre animado de 170 ms). Los formularios usan `shead()` y las clases `.choice`, `.lv.dl`, `.sgrp`, etc.
- Juego: `startGame` → `beginGame` → `show('game')` → `buildBoard` + `layout()` + `render()`. `render()` pinta todo desde `G` y **conserva las clases de efecto** (`wave`, `put`, `shake`).
- `layout()` calcula `--bs` (tamaño del tablero) y `--cs` (celda) y decide el modo: **vertical** (`#game.port`), **horizontal** y **teléfono horizontal** (`#game.short`, alto < 520 px).
- Progresión: `levelState(k)` decide si un nivel está abierto (3 victorias en el anterior, o `baseLevel`, o haber ganado uno superior, o `unlockAll`). Prueba de nivel: `welcome`, `placementIntro`, `startPlacement`, `placementRound`, `placementFinish` (4 rondas con `PL_K` casillas y límite de tiempo `PL_SPC` s/casilla; se superan con ≤1 error).
- Animaciones: `celebrateUnits` (ola + cartel), `celebrate`/`boardFinale`/`confetti` (victoria, retrasa 2,1 s la hoja de resultados), `boardIntro`, `fx`, `setNum`, `countUp`. Todo respeta `prefers-reduced-motion` (`reduced()`).

## PWA (`sw.js`)
Estrategia **network-first con `cache:'no-cache'`** para archivos del mismo origen y caché como respaldo sin conexión; precarga con `cache:'reload'`. `skipWaiting` + `clients.claim`; la app se registra con `updateViaCache:'none'`, consulta actualizaciones al cargar y al volver a primer plano, y recarga (o avisa con un toast si hay partida en curso). **Sube `VERSION` en cada entrega.** GitHub Pages sirve con `max-age=600`, por eso el usuario a veces debe cerrar y abrir la app dos veces para ver un cambio.

## Pruebas (`tools/`)
- `test-generator.js`: unicidad y niveles por variante y semilla reproducible.
- `test-hints.js`: simula 450 puzzles; ninguna pista ni eliminación contradice la solución.
- `e2e.js`: ~46 comprobaciones con Playwright (variantes, modos, práctica, importar, enlace `#p=`, estadísticas, copia de seguridad, desbloqueo y prueba de nivel). Usa `__sudoku` para forzar estados. **La victoria tarda ~2,1 s en mostrar la hoja**: tras ganar, espera ≥2,5 s.
- `screenshots.js`: regenera `docs/screenshots` con datos de ejemplo (las capturas muestran estadísticas ficticias).
- `make-icons.js`: genera los iconos PNG a partir de `icons/icon.svg`.

## Trampas conocidas
- **Especificidad CSS**: `.stats>div` gana a `.st-time`; usa `.stats>.st-time`. El CSS está en un solo archivo y los últimos bloques sobrescriben a los primeros (por eso hay reglas con `:has()`, `!important` y selectores largos para el centrado vertical de `.modal.full`).
- **Nombres de `@keyframes` duplicados** se pisan entre sí (ya pasó con `pop`; ahora el de la medalla es `medalpop`).
- **iOS**: la PWA instalada y Safari tienen `localStorage` separados; avisar siempre de exportar antes de reinstalar.
- `#modal` abierto tapa los clics: en pruebas ciérralo (`classList.add('hidden')`) o marca `S.onboarded = true` para no ver la bienvenida.
- El proxy del entorno de Claude solo permite hosts autorizados; para comprobar el sitio publicado `avr1515.github.io` debe estar en la lista.

## Ideas pendientes
Ver el final de `ROADMAP.md`: variantes Killer / Jigsaw / 16×16, importar desde foto (OCR), QR de progreso, más técnicas (tríos, Swordfish, XY-Wing), tests en GitHub Actions, inglés. Lo que requiere servidor (ranking, duelos, nube, push) está descartado.
