# Del inicio a la consulta por WhatsApp

## Resultado en la copia local

| Al volver a Reparación antes del cambio | Al volver ahora |
| --- | --- |
| ![La plantilla había reemplazado la consulta](../privado/pruebas/auditoria-despues.png) | ![Se conserva el texto escrito](../privado/pruebas/consulta-despues.png) |

1. Cada servicio conserva su propio texto durante la visita. La página usa memoria temporal y no guarda las consultas en el almacenamiento del navegador.
2. Si borrás todo o dejás sólo espacios, el enlace abre el chat sin mensaje. La elección se mantiene al cambiar de servicio y volver.
3. Los tres enlaces del menú tienen 44 px de alto donde se muestran. El tamaño, la posición y la tipografía de las palabras se mantienen.
4. En la portada y la galería, el enlace de inicio tiene un espacio entre «TuBit» y «Técnico» que permite reconocer ambas palabras. Axe dejó de señalar la diferencia entre el texto visible y el nombre accesible.

Con la demo en 4330, ejecutá `node tests/auditoria.mjs`. La prueba falla si reaparece alguno de los problemas y registra el recorrido en [celular](../privado/pruebas/consulta-04-vuelta.png) y [escritorio](../privado/pruebas/consulta-05-escritorio.png). Se probaron 360, 390, 768 y 1440 px en Edge, con teclado y sin abrir WhatsApp. Queda pendiente verificar con un teléfono físico y tecnologías de asistencia.

<details>
<summary>Auditoría original antes de los ajustes</summary>

**Primero conservaría lo que escribe la persona.** El chip, el botón lima y las tres opciones ayudan a encontrar cómo consultar. El problema aparece cuando alguien duda entre dos servicios y pierde los detalles de su PC.

| 3. Al escribir en Reparación | 4. Al volver desde Mantenimiento |
| --- | --- |
| ![Consulta sobre una PC que se apaga al jugar](../privado/pruebas/auditoria-antes.png) | ![La plantilla reemplazó la consulta](../privado/pruebas/auditoria-despues.png) |

## Recorrido probado

1. **Entrar a la portada · bien.** Se ven la especialidad, Villa Adelina y el acceso a la consulta en la primera pantalla del [celular](../privado/pruebas/auditoria-01-celular.png) y de la [compu](../privado/pruebas/auditoria-01-escritorio.png). Conservaría la composición.
2. **Elegir servicio · bien.** Al tocar «Elegí tu servicio» y pulsar Tab, el [foco en Reparación](../privado/pruebas/auditoria-02-servicios.png) se distingue del círculo de selección. Cada opción y el botón de WhatsApp miden al menos 44 px de alto en los cuatro anchos probados.
3. **Escribir y revisar · bien.** Con el teclado llegué al mensaje y a «Abrir WhatsApp». El enlace conserva la [consulta escrita](../privado/pruebas/auditoria-03-consulta.png), incluidos los signos de pregunta.
4. **Cambiar de idea · se pierde lo escrito.** Al elegir [Mantenimiento](../privado/pruebas/auditoria-04-cambio.png) aparece su plantilla. Al [volver a Reparación](../privado/pruebas/auditoria-04-vuelta.png) reaparece el texto genérico. Desaparecen el síntoma y la pregunta por el jueves.
5. **Borrar el texto · el enlace difiere del campo.** En Armado a medida, con el [campo vacío](../privado/pruebas/auditoria-05-vacio.png), el enlace vuelve a incluir la plantilla. Con una [consulta personalizada en escritorio](../privado/pruebas/auditoria-05-escritorio.png) lleva el texto correcto. La ayuda sobre el modelo o qué pasó se ajusta poco a quien quiere armar una PC desde cero.

## Qué mejoraría en orden de prioridad

1. **Conservar un borrador por servicio** mientras la pestaña siga abierta. Al volver a una opción, recuperar el texto exacto, incluso si está vacío. Mantenerlo sólo en memoria. Así se resuelve el paso 4 sin guardar consultas en el dispositivo.
2. **Respetar el campo vacío** en el paso 5. Si se borra todo, abrir el chat sin texto prearmado. La persona puede completar su mensaje en WhatsApp. Para Armado usaría una pista como «Contame para qué vas a usar la PC y si ya tenés alguna pieza».
3. **Facilitar el uso de la cabecera** del paso 1. A 768 y 1440 px, los enlaces Servicios, El taller y Preguntas tienen 20 px de alto. Ampliaría la zona táctil a 44 px dentro del espacio existente. Es el objetivo del proyecto. Esa medida por sí sola no demuestra una infracción de accesibilidad.
4. **Ajustar el nombre del enlace de inicio** del paso 1. A 390, 768 y 1440 px, axe marcó `label-content-name-mismatch`. El texto interno «TuBitTÉCNICO» se compara con «TuBit Técnico, inicio». En una prueba temporal en el navegador, separar las palabras con un espacio eliminó el aviso. Verificar con control por voz antes de darlo por resuelto.

Las capturas originales se conservan en `privado/pruebas/auditoria-*.png`, fuera de Git.

</details>
