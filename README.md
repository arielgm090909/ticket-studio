# Ticket Studio

App local para convertir capturas de apuestas en tickets PNG idénticos a la plantilla de Photoshop, sin abrir Photoshop.

```
Capturas (subida / pegado / carpeta)
        │
        ▼
Preprocesado (rotar, redimensionar, comprimir)
        │
        ▼
Gemini 3.5 Flash-Lite ──► JSON con los 6 campos
        │
        ▼
Validadores deterministas (solo avisan, no reescriben)
        │
        ▼
Tabla editable ──► vista previa ──► PNG / ZIP / guardar en listos
```

## Requisitos

- Node.js 22+ (probado con v26)
- Una API key de Google AI Studio con acceso a `gemini-3.5-flash-lite`

## Configuración

Crea o edita `.env.local` en la raíz:

```env
GEMINI_API_KEY=tu_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
INPUT_DIR=C:\Users\ArielPC\Downloads\bot\imagenes
OUTPUT_DIR=C:\Users\ArielPC\Downloads\bot\listos
```

`.env.local` está ignorado por git. La API key nunca se envía al navegador.

## Ejecutar

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`.

Producción local:

```bash
npm run build
npm start
```

## Uso

1. **Capturas:** arrastra imágenes, pégalas con `Ctrl+V` o elige hasta 40 archivos.
2. **Carpeta:** escribe `N` y pulsa **Escanear** para procesar las `N` imágenes más recientes de `INPUT_DIR`.
3. **Revisión:** cada fila es editable. Los avisos detectan cuota inválida, montos inválidos, campos faltantes y payout que no coincide. No se corrige nada automáticamente.
4. **Vista previa:** se genera con el fondo, las 4 fuentes y la marca de agua reales. Clic para ampliar. Las vistas previas se generan **una a una con una espera configurable** (por defecto 3 minutos) entre imagen e imagen: la primera sale al instante y se muestra la cuenta regresiva sobre la cuadrícula.
5. **Descarga:**
   - **Descargar ZIP** entrega todos los PNG seleccionados en un ZIP.
   - **Descargar imágenes** guarda cada PNG por separado.
   - Nombres: `N - apuesta - evento - monto.png` (monto sin `$` ni comas, caracteres ilegales reemplazados por `-`).
6. **Ajustes (protegido):** el antiguo panel “Sistema” ahora es un botón **Ajustes** en la barra lateral. Pide contraseña y dentro permite cambiar el **retraso en minutos** entre vistas previas (0 = sin retraso) y **activar/desactivar la creación de tickets** (al desactivarla no se generan vistas previas ni descargas). Los ajustes se guardan en el navegador.

### Reglas de extracción

- `apuesta`: solo la línea superior, nunca la cuota.
- `mercado`: literal, con mayúsculas/minúsculas y puntuación originales.
- `evento`: literal, conservando `@`, `vs`, guiones, etc.
- `cuota`: odds americanas con signo (`-145`, `+120`).
- `monto`: Wager literal con `$`, comas y punto decimal.
- `ganancia`: Payout literal (retorno total, no la utilidad).
- Si un campo no se ve: `N/A`.
- Deduplicado: solo coincidencias exactas de los 6 campos. Mismo ticket con otro monto cuenta como distinto.

### Ticket

- Lienzo `1206 × 1146`.
- Fondo y watermark exportados del PSD (`public/assets`).
- Fuentes: `apuestaletra1-Medium`, `mercado3-Bold`, `eventoe3-Regular`, `nenu-Regular`.
- El watermark aparece por defecto cuando `monto > 2000`; en la tabla de revisión puedes activarlo o quitarlo por fila con la casilla **Marca**.
- Render con `@resvg/resvg-js`, sin navegador ni Photoshop.

## Estructura

```
src/app/api/config      configuración de carpetas y siguiente número
src/app/api/extract     subida + extracción con Gemini
src/app/api/scan        lectura de INPUT_DIR + extracción
src/app/api/preview     render de vistas previas
src/app/api/tickets     ZIP o guardado en OUTPUT_DIR
src/lib/render.ts       SVG + PNG del ticket
src/lib/gemini.ts       prompt, esquema JSON, reintentos y concurrencia
src/lib/ticket.ts       validaciones, dedupe, nombres y reglas
src/components/         interfaz
public/assets/          fondo, watermark y fuentes
```

## Notas

- Es una app local: lee y escribe carpetas de tu PC. En Netlify habría que desactivar el modo carpeta y usar solo subida/descarga.
- Si Gemini devuelve una fila con alertas, revísala antes de generar. El validador de payout usa la fórmula de odds americanas con tolerancia de $0.02.
- La clave que se compartió en el chat quedó expuesta: rótala en Google AI Studio y actualiza `.env.local`.
