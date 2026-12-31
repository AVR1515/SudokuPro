# 🗺️ SudokuPro – Roadmap

Sudoku **sin anuncios, gratis y con mapas ilimitados**, instalable como PWA (tableta, móvil, laptop) y publicado con GitHub Pages.
Tecnología: HTML + CSS + JavaScript puro (sin build, sin dependencias). Todo corre en el navegador y funciona offline.

Leyenda: ✅ hecho · 🚧 en curso · ⬜ pendiente

## Fase 0 – Fundamentos ✅
- ✅ Repositorio, estructura de carpetas y `.nojekyll` para GitHub Pages
- ✅ Decisión de stack: vanilla JS, sin framework (rápido, simple de mantener)

## Fase 1 – Motor de puzzles ✅
- ✅ Solucionador con backtracking + heurística MRV
- ✅ Generador ilimitado con **solución única garantizada** (verificada con `tools/test-generator.js`)
- ✅ 5 niveles: Fácil, Medio, Difícil, Experto, Maestro (graduados con un solver lógico: *naked/hidden singles*)
- ✅ Semillas reproducibles (base del reto diario)
- ✅ Tablero generado en milisegundos, sin servidor

## Fase 2 – Juego principal ✅
- ✅ Tablero con resaltado de fila/columna/caja y números iguales
- ✅ Teclado numérico 3×3 (tableta) / fila de 9 (móvil), oculta números completados
- ✅ Notas (lápiz), borrar, deshacer, pistas (3 por partida o ilimitadas)
- ✅ Errores 0/3 (con opción «continuar» gratis), puntaje, cronómetro, pausa
- ✅ Animación al completar fila/columna/caja, confeti al ganar
- ✅ Atajos de teclado (1-9, N, H, P, Z, flechas)

## Fase 3 – Diseño tipo tableta ✅
- ✅ Pantalla de inicio con tarjetas (reto diario, partida en curso, victorias), mejor puntuación y botón *Nuevo juego*
- ✅ Distribución horizontal (tablero + panel) y vertical (móvil)
- ✅ Modo oscuro y ajustes
- ✅ Navegación inferior: Inicio · Retos diarios · Yo

## Fase 4 – Progreso del jugador ✅
- ✅ Guardado automático de la partida (localStorage), continuar después
- ✅ Estadísticas por nivel (jugadas, ganadas, mejor tiempo, media)
- ✅ Racha de días y mejor puntuación
- ✅ Retos diarios con calendario (mismo puzzle para cada fecha)

## Fase 5 – PWA ✅
- ✅ `manifest.webmanifest` + iconos (normal, maskable, Apple touch)
- ✅ Service worker: funciona **100 % offline** tras la primera visita
- ✅ Instalable en iPad/iPhone (Compartir → Añadir a pantalla de inicio), Android y Chrome/Edge

## Fase 6 – Publicación ⬜ (siguiente)
- ⬜ Activar GitHub Pages (Settings → Pages → *Deploy from a branch* → `main` / root)
- ⬜ Probar la instalación en la tableta real
- ⬜ Ajustar detalles visuales comparando con la tableta

## Fase 6b – Móvil vertical ✅
- ✅ Contenido repartido para ocupar toda la pantalla (sin hueco abajo)
- ✅ Cronómetro movido a la fila de estadísticas; barra superior limpia
- ✅ Corregido: filas vacías del tablero ya no se aplastan

## Fase 7 – Mejoras de juego ⬜
- ⬜ Pista inteligente que explica la técnica (no solo revela el número)
- ⬜ Resaltar candidatos automáticos (botón «notas automáticas»)
- ⬜ Más técnicas en el graduador (pares, tríos, X-Wing) para niveles Experto/Maestro más fieles
- ⬜ Selección de número primero y luego celdas (modo rápido)
- ⬜ Sonidos y vibración configurables

## Fase 8 – Más modos ⬜
- ⬜ Sudoku Diagonal, Killer y Sudoku 6×6 para niños
- ⬜ Desafíos semanales y logros/insignias
- ⬜ Partidas «sin errores» y contrarreloj

## Fase 9 – Calidad y extras ⬜
- ⬜ Exportar / importar progreso (archivo JSON) para pasarlo entre dispositivos
- ⬜ Tests automáticos en GitHub Actions (generador + pruebas de interfaz)
- ⬜ Accesibilidad: lector de pantalla, alto contraste, tamaño de fuente
- ⬜ Idiomas (ES / EN)

## Ideas para superar a otros Sudoku (por priorizar)
**Estadísticas y análisis**
- ⬜ Gráficas de progreso: tiempos por nivel, tendencia semanal, mapa de calor de días jugados
- ⬜ Análisis de tus errores: qué dígitos/técnicas fallas más
- ⬜ Repetición de la partida (replay) y resumen post-partida
- ⬜ Tiempo «limpio» (sin pistas ni errores) separado del tiempo total

**Ranking y competición (requiere un pequeño backend o Supabase/Firebase gratuito)**
- ⬜ Ranking del reto diario (mismo puzzle para todos, mejor tiempo)
- ⬜ Partidas clasificatorias con puntos tipo ELO por nivel
- ⬜ Duelos contra amigos con un enlace/código (mismo puzzle, quién termina antes)
- ⬜ Ranking local sin servidor: tus mejores 10 tiempos por nivel

**Aprendizaje**
- ⬜ Pistas que enseñan la técnica (naked/hidden pairs, X-Wing…) con la explicación visual
- ⬜ Modo práctica: puzzles diseñados para entrenar una técnica concreta
- ⬜ Verificar el tablero / «¿voy bien?» sin revelar la solución

**Jugabilidad**
- ⬜ Importar un puzzle (periódico/foto) escribiendo o escaneando los números
- ⬜ Variantes: Diagonal, Killer, Irregular (Jigsaw), 6×6, 16×16
- ⬜ Autocompletar notas, candidatos resaltados, resaltado de pares
- ⬜ Contrarreloj, «sin errores», maratón de 5 puzzles
- ⬜ Logros, insignias y metas semanales

**Personalización**
- ⬜ Temas de color, tamaño de fuente, alto contraste y modo daltónico
- ⬜ Sonidos, vibración y música ambiental opcionales

**Datos y dispositivos**
- ⬜ Exportar/importar progreso entre dispositivos (JSON o código QR)
- ⬜ Sincronización opcional en la nube con inicio de sesión
- ⬜ Notificación diaria del reto (PWA push)
