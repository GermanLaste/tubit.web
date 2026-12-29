# Trabajo con IA

- Al empezar, leé PROYECTO.md una vez. El pedido actual tiene prioridad. Si la carpeta es nueva, usá la conversación para concretar el objetivo y una prueba de éxito. Preguntá solo si falta una decisión que cambie el resultado.
- Trabajá en un paso comprobable. Plan breve solo si hay varias etapas. Buscá por nombre o símbolo y leé fragmentos relevantes. Evitá cargar historiales, dependencias, binarios y registros completos.
- Seguí las convenciones del proyecto. Adaptá las carpetas al lenguaje o motor elegido. Preferí herramientas existentes y cambios pequeños. Si hay Git, revisá el estado antes de editar. Conservá cambios ajenos y originales. No expongas secretos ni publiques sin permiso.
- Para corregir errores, reproducí el fallo primero si es posible. Agregá pruebas útiles y ejecutá las comprobaciones pertinentes. Revisá el cambio final. Si dos intentos no aportan evidencia, cambiá de enfoque o explicá el bloqueo.
- Al cerrar, indicá resultado, pruebas y límites en español sencillo. Si hubo avances o bloqueos, actualizá PROYECTO.md en pocas líneas, sin acumular relatos. Guardá comandos verificados en README.md. Si se pidió un commit, incluí solo archivos pertinentes.

## TuBit
- Alcance y criterios en docs/TALLER.md. Marca en DESIGN.md y oferta pública en PRODUCT.md. Leé sólo la etapa pertinente y los archivos que toca. Ante diferencias con el README original verificá la implementación.
- Antes y después de tocar la interfaz, revisar capturas reales y flujos de teclado. No regenerar los patrones de referencia para ocultar diferencias. Usar las capacidades disponibles de diseño frontend, accesibilidad y Playwright. No instalar extensiones desconocidas.
- Separar datos privados, vistas de impresión y proyecciones públicas con listas explícitas de campos. Prohibidos datos reales en pruebas, registros, prompts o Git. No exponer claves en PUBLIC_*.
- Ningún cobro, cambio fiscal, publicación o mensaje externo a partir de una inferencia. Para costos, permisos o acciones irreversibles resolver primero lo local y documentar el bloqueo.
- Una sola rama de trabajo. Sin despliegue, push ni commit salvo pedido. No mezclar la plantilla superior con esta aplicación.

## Cómo elegir las pruebas
- Partí del pedido y de los cambios de esta tarea. No amplíes la revisión por archivos que ya estaban modificados. Elegí la comprobación más chica que detectaría una regresión. Ver [guía rápida](README.md#pruebas-por-cambio).
- Para documentación o instrucciones, revisá el cambio y los enlaces afectados. Para lógica aislada, ejecutá el archivo de prueba correspondiente. Para interfaz, revisá capturas y teclado del flujo afectado y probá ese recorrido.
- Si cambia código compartido, permisos, datos o impresión, cubrí también los consumidores y riesgos afectados. Reservá las suites completas para pedidos explícitos, entregas o cambios transversales que las justifiquen. Explicá brevemente qué riesgo cubren.
- Agrupá ediciones antes de probar. Si hay varios agentes, repartí las verificaciones sin duplicarlas. Reutilizá resultados mientras no cambien las dependencias del caso ni el entorno. Si una suite se corta, repetí el caso fallido y los afectados por el arreglo, luego continuá con los pendientes.
