# SudokuPro

Sudoku **gratis, sin anuncios y sin límites**: mapas ilimitados generados en tu dispositivo, 5 niveles de dificultad, reto diario, estadísticas y modo oscuro. Es una **PWA**: se instala en tableta, móvil o laptop y funciona sin conexión.

![Juego en tableta](docs/screenshots/03-juego-tablet.png)

## Jugar / instalar
1. Publica con **GitHub Pages**: *Settings → Pages → Deploy from a branch → `main` / `(root)`*.
2. Abre la URL (`https://<usuario>.github.io/SudokuPro/`).
3. Instala: **iPad/iPhone** Safari → Compartir → *Añadir a pantalla de inicio* · **Android/Chrome/Edge** → icono *Instalar*.

## Desarrollo local
```bash
python3 -m http.server 8000   # y abre http://localhost:8000
node tools/test-generator.js  # verifica unicidad de soluciones y niveles
```

## Estructura
| Ruta | Qué es |
|---|---|
| `index.html`, `css/style.css` | Interfaz |
| `js/generator.js` | Solucionador + generador + graduación de dificultad |
| `js/app.js` | Lógica del juego, pantallas, ajustes, estadísticas |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA |
| `ROADMAP.md` | Plan por fases |
| `docs/screenshots/` | Capturas de cada fase |

Los datos (partida, estadísticas, ajustes) se guardan solo en tu navegador (`localStorage`). Sin cuentas, sin rastreo.
