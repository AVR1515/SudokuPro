# SudokuPro

Sudoku **gratis, sin anuncios y sin límites**: mapas ilimitados generados en tu dispositivo, 5 niveles, variantes Diagonal y Mini 6×6, modos Contrarreloj / Sin errores / Maratón, pistas que enseñan técnicas, reto diario, estadísticas con gráficas, logros y temas. Progresión por niveles con prueba de nivel inicial. Es una **PWA**: se instala en tableta, móvil o laptop y funciona sin conexión.

![Juego en tableta](docs/screenshots/03-juego-tablet-pista.png)

## Jugar / instalar
1. Publica con **GitHub Pages**: *Settings → Pages → Deploy from a branch → `main` / `(root)`*.
2. Abre la URL (`https://<usuario>.github.io/SudokuPro/`).
3. Instala: **iPad/iPhone** Safari → Compartir → *Añadir a pantalla de inicio* · **Android/Chrome/Edge** → icono *Instalar*.

## Desarrollo local
```bash
python3 -m http.server 8000   # y abre http://localhost:8000
node tools/test-generator.js  # unicidad de soluciones y niveles, por variante
node tools/test-hints.js      # las pistas nunca contradicen la solución
NODE_PATH=$(npm root -g) node tools/e2e.js   # prueba de extremo a extremo (requiere playwright)
```

## Estructura
| Ruta | Qué es |
|---|---|
| `index.html`, `css/style.css` | Interfaz |
| `js/generator.js` | Motor genérico: solucionador, generador y dificultad por variante |
| `js/hints.js` | Pistas que explican la técnica (single, pares, apuntador, X-Wing…) |
| `js/stats.js` | Estadísticas, gráficas SVG, logros y metas |
| `js/sound.js` | Sonidos y música ambiental (WebAudio) |
| `js/app.js` | Pantallas, partidas, modos, ajustes, copia de seguridad |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA |
| `ROADMAP.md` | Plan por fases |
| `docs/screenshots/` | Capturas de cada fase |

Los datos (partida, estadísticas, ajustes) se guardan solo en tu navegador (`localStorage`). Sin cuentas, sin rastreo.
