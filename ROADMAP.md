# 🗺️ SudokuPro – Roadmap

Sudoku **sin anuncios, gratis y con mapas ilimitados**, instalable como PWA (tableta, móvil, laptop) y publicado con GitHub Pages.
Tecnología: HTML + CSS + JavaScript puro (sin build, sin dependencias). Todo corre en el navegador y funciona offline.

> **Estado: versión 1.0 cerrada** (fases 0–17 completadas). Las ideas pendientes están al final. Para retomar el proyecto lee primero `CLAUDE.md` y `docs/ARQUITECTURA.md`.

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

## Fase 6 – Publicación ✅
- ✅ GitHub Pages activo (*Deploy from a branch* → `main` / root): https://avr1515.github.io/SudokuPro/
- ✅ Detalles visuales ajustados con capturas del móvil y la tableta reales del usuario

## Fase 6b – Móvil vertical ✅
- ✅ Contenido repartido para ocupar toda la pantalla (sin hueco abajo)
- ✅ Cronómetro movido a la fila de estadísticas; barra superior limpia
- ✅ Corregido: filas vacías del tablero ya no se aplastan

## Fase 7 – Mejoras de juego ✅
- ✅ **Pistas que enseñan**: Único candidato, Único lugar, Pareja desnuda, Pareja/trío apuntador, Línea–caja, Pareja oculta y X-Wing, con explicación y celdas resaltadas (verificadas contra la solución)
- ✅ Notas automáticas, «Verificar tablero» (¿voy bien?) y reiniciar partida
- ✅ Modo rápido: elige un número y toca las casillas
- ✅ Sonidos, vibración y música ambiental (opcionales, generados sin archivos)

## Fase 8 – Más modos ✅
- ✅ Variantes: **Diagonal** y **Mini 6×6**
- ✅ Modos: **Contrarreloj**, **Sin errores** y **Maratón de 5**
- ✅ **Entrenar técnicas**: puzzles preparados para practicar cada técnica
- ✅ Importar puzzles (texto) y **compartir por enlace** para retar a un amigo
- ✅ Logros (23) y metas semanales

## Fase 9 – Estadísticas y calidad ✅
- ✅ Gráficas: tiempos recientes, victorias por semana, mapa de calor de días, errores por dígito
- ✅ Mejores 10 tiempos por nivel, tiempo «limpio», filtro por variante
- ✅ Repetición de las últimas 10 victorias
- ✅ Temas de color, modo oscuro neutro/automático, números grandes, alto contraste y modo daltónico
- ✅ Exportar/importar progreso (código o archivo .json)
- ✅ Pruebas automáticas: `tools/test-generator.js`, `tools/test-hints.js`, `tools/e2e.js`

## Fase 10 – Progresión y prueba de nivel ✅
- ✅ Desbloqueo por niveles: gana 3 partidas en un nivel para abrir el siguiente (con progreso y aviso al desbloquear)
- ✅ Bienvenida: «Soy nuevo» (desde Fácil) o «Ya he jugado» (prueba de nivel)
- ✅ Prueba de nivel adaptativa de hasta 4 rondas (Fácil → Experto): se mide tiempo y errores y se desbloquea hasta tu nivel
- ✅ Repetir la prueba desde *Yo → Ajustes* (solo puede subir el nivel) y opción «Desbloquear todos los niveles»
- ✅ El reto diario siempre está disponible

## Fase 11 – Rediseño visual ✅
- ✅ Bienvenida con logo, ventajas y dos tarjetas de elección
- ✅ Prueba de nivel con pasos de colores por ronda, reglas con iconos y medalla de resultado con tu nivel
- ✅ «Nuevo juego» con iconos, colores y estrellas por dificultad; menú de partida, entrenar e importar con iconos
- ✅ Ajustes agrupados en tarjetas (Juego / Sonido / Apariencia) con icono por opción
- ✅ Perfil en *Yo* con rango (Novato → Leyenda), barra de progreso y racha; estadísticas con iconos de color

## Fase 12 – Páginas a pantalla completa ✅
- ✅ Bienvenida, prueba de nivel, resultado, nuevo juego, menú, ajustes, importar, entrenar y pantallas de victoria/derrota ocupan toda la pantalla (sin fondo oscuro detrás)
- ✅ Más espacio entre elementos, botón principal anclado abajo y contenido centrado en tableta

## Fase 13 – Revisión de pantallas ✅
- ✅ Inicio centrado en vertical, meta semanal en tarjeta con barra visible
- ✅ Retos diarios centrado y con botón «Jugar el reto de hoy»

## Fase 14 – Teléfono en horizontal ✅
- ✅ Modo propio para pantallas bajas (< 520 px de alto): tablero a toda la altura, estadísticas y herramientas compactas, teclado numérico que ocupa el espacio restante sin salirse

## Fase 15 – Tableta en horizontal ✅
- ✅ La pista ocupa el lugar del teclado sin mover estadísticas ni herramientas
- ✅ Estadísticas con más aire (sin icono de trofeo en paneles estrechos)

## Fase 16 – Animaciones de juego ✅
- ✅ Fila, columna, caja y diagonal completas: ola de color (azul/verde/naranja/morado) que se expande desde la casilla colocada, con cartel flotante de puntos y «¡Combo ×N!»
- ✅ Victoria: ola arcoíris diagonal sobre el tablero, brillo dorado, banner «¡Completado!» y cañones de confeti desde las esquinas (con estrellas y serpentinas) antes de los resultados
- ✅ Vibración en móviles y respeto de «reducir movimiento» del sistema

## Fase 17 – Transiciones y microanimaciones ✅
- ✅ Cambio de pantallas y pestañas con desvanecido; tarjetas de Inicio y estadísticas con entrada escalonada
- ✅ Tablero que aparece en cascada diagonal; número colocado con rebote; error con sacudida (casilla y tablero) y vibración
- ✅ Hojas con fondo que aparece y cierre animado; avisos con entrada/salida; puntuación final con cuenta ascendente
- ✅ Contadores de puntos y errores con pulso; dígitos completados del teclado se desvanecen; pista con brillo pulsante
- ✅ Barras de progreso y gráficas que crecen; llama de racha viva; iconos de la barra inferior con rebote; botones con respuesta al toque

## Pendiente / ideas futuras ⬜
**Sin servidor, aún por hacer**
- ⬜ Variantes Killer, Irregular (Jigsaw) y 16×16
- ⬜ Importar un puzzle desde una foto (OCR)
- ⬜ Código QR para pasar el progreso
- ⬜ Más técnicas (tríos, Swordfish, XY-Wing)
- ⬜ Tests en GitHub Actions, idiomas (ES/EN)

**Requieren servidor (descartado por ahora)**
- ⬜ Ranking del reto diario y partidas clasificatorias (ELO)
- ⬜ Duelos en tiempo real, sincronización en la nube
- ⬜ Notificaciones push del reto diario
