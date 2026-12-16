# IDWatermark

Una librería moderna para crear marcas de agua holográficas en imágenes utilizando OffscreenCanvas. Ideal para protección de documentos, certificados digitales o cualquier imagen que requiera una marca de agua con efecto holográfico.

## Características

- ✨ Efectos holográficos personalizables
- 🎨 Control total sobre colores y degradados
- 🖼️ Soporte para múltiples formatos de imagen
- 🚀 Rendimiento optimizado con OffscreenCanvas
- 👷 Compatible con Web Workers
- 🔄 Procesamiento asíncrono

![watermark-id](/example.png)

## Instalación

```bash
npm install @videsk/id-watermark
```

## Uso Básico

```javascript
import IDWatermark from '@videsk/id-watermark';

const watermarker = new IDWatermark();

// Procesar una imagen
const imageBlob = await fetch('image.jpg').then(r => r.blob());
const watermarkedBlob = await watermarker.addWatermark(imageBlob, 'CONFIDENTIAL');
```

## Configuración

La librería acepta las siguientes opciones de configuración:

```javascript
const watermarker = new IDWatermark({
  fontSize: 12,          // Tamaño de la fuente
  fontFamily: 'Courier New', // Familia de fuente
  opacity: 1,           // Opacidad de la marca de agua (0-1)
  baseHue: 270,         // Color base (0-360)
  hueStep: 3,           // Incremento de color entre caracteres
  grayscale: false,     // Convertir imagen a escala de grises
  bitmapOptions: {}     // Opciones para createImageBitmap
});
```

## Entendiendo los Valores de Hue

El efecto holográfico se basa en la manipulación del espacio de color HSL (Hue, Saturation, Lightness). El parámetro `hue` determina el color base y su progresión:

### baseHue (0-360)

El valor `baseHue` representa el color inicial en el círculo cromático:

- 0/360: Rojo
- 60: Amarillo
- 120: Verde
- 180: Cian
- 240: Azul
- 270: Violeta (valor por defecto)
- 300: Magenta

### hueStep

El `hueStep` controla cuánto cambia el color entre caracteres consecutivos:

- Valores bajos (1-5): Cambios suaves y graduales
- Valores medios (5-15): Efecto rainbow moderado
- Valores altos (15+): Cambios dramáticos de color

### Ejemplos de Combinaciones

```javascript
// Efecto holográfico suave en tonos violetas
const subtleHolographic = new IDWatermark({
  baseHue: 270,
  hueStep: 3
});

// Efecto rainbow vibrante
const rainbowEffect = new IDWatermark({
  baseHue: 0,
  hueStep: 15
});

// Efecto monocromático azul
const blueMonochrome = new IDWatermark({
  baseHue: 240,
  hueStep: 1
});
```

## API

### Métodos Principales

#### `addWatermark(imageInput, watermarkText, encodeOptions)`

Añade una marca de agua a una imagen.

```javascript
const result = await watermarker.addWatermark(
  imageBlob,
  'CONFIDENTIAL',
  { type: 'image/jpeg', quality: 0.9 }
);
```

##### Parámetros
- `imageInput`: File | Blob | ImageData | ImageBitmap | OffscreenCanvas | VideoFrame | HTMLImageElement
- `watermarkText`: string
- `encodeOptions`: Object (opcional)
  - `type`: string (e.g., 'image/jpeg', 'image/png')
  - `quality`: number (0-1)

#### `createPDF(images, watermarkText, options)`

Aplica la marca de agua a una o más imágenes y devuelve un único PDF como `Blob`, todo en el navegador (sin servidor ni dependencias extra). Uso típico: frente y reverso de una cédula en una página A4.

```javascript
const pdf = await watermarker.createPDF(
  [frenteFile, reversoFile],
  'SOLO PARA VERIFICACIÓN KYC',
  { pageSize: 'A4', imagesPerPage: 2, title: 'Cédula de identidad' }
);
```

La marca de agua se incrusta en los píxeles antes de generar el PDF, y solo se incluye el JPEG con la marca: no existe una capa de marca de agua separada que se pueda eliminar con un editor de PDF, y el archivo original (incluida su metadata EXIF, p. ej. GPS) nunca llega al documento.

##### Parámetros
- `images`: una imagen o un array de imágenes (mismos tipos que `addWatermark`), en orden de página
- `watermarkText`: string
- `options`: Object (opcional)
  - `pageSize`: `'A4'` (por defecto) | `'Letter'` | `'Legal'` | `'fit'` | `[ancho, alto]` en puntos (72pt = 1 pulgada). `'fit'` ajusta cada página al tamaño de su imagen
  - `orientation`: `'portrait'` (por defecto) | `'landscape'`
  - `imagesPerPage`: imágenes apiladas verticalmente por página (por defecto `1`, usa `2` para frente/reverso)
  - `margin`: margen de página en puntos (por defecto `36`)
  - `gap`: espacio entre imágenes de la misma página, en puntos (por defecto `18`)
  - `dpi`: solo para `'fit'`, píxeles por pulgada usados para dimensionar cada página (por defecto `150`)
  - `maxDimension`: lado más largo en píxeles antes de aplicar la marca (por defecto `2000`, `0` mantiene el tamaño original)
  - `quality`: calidad JPEG de las imágenes incrustadas, 0-1 (por defecto `0.92`)
  - `title`, `author`, `subject`: metadata del PDF

> `fontSize` está en píxeles de la imagen procesada, por lo que la densidad de la marca depende de `maxDimension`.

### Propiedades Configurables

Todas las propiedades pueden ser modificadas en tiempo de ejecución:

```javascript
watermarker.fontSize = 24;
watermarker.opacity = 0.7;
watermarker.baseHue = 180;
```

## Demo

`public/` contiene un demo construido con los web components de Videsk: carga imágenes (p. ej. ambos lados de una cédula), ajusta la marca de agua con una vista previa en vivo de las páginas del PDF y descarga el PDF o las imágenes. Todo corre en el navegador.

```bash
npm run dev   # compila public/bundle.js en modo watch y sirve public/ en http://localhost:8080
```

Los componentes se cargan desde el CDN de Videsk, fijados a una versión y con Subresource Integrity para cada módulo: como la página maneja documentos de identidad, un archivo del CDN modificado se bloquea en vez de ejecutarse. Para cambiar de versión, regenera el bloque fijado en `public/index.html` (verifica cada archivo contra el `sri.json` de la release):

```bash
npm run cubekit:pin -- 2.5.0
```

### Deploy

`public/` es un sitio estático. En Cloudflare Pages (o cualquier hosting estático que lea un archivo `_headers`):

- Build command: `npm run build:demo`
- Build output directory: `public`
- Variable de entorno: `NODE_VERSION=22`

`build:demo` compila la librería, copia el bundle a `public/bundle.js` y escribe el hash del import map inline en la Content-Security-Policy de `public/_headers`. Esa CSP no permite conexiones ni scripts inline aparte del import map, y exige Trusted Types, así que la página no tiene forma de enviar las imágenes a ningún lado.

## Uso con Web Workers (Ejemplo Conceptual)

```javascript
// main.js
const worker = new Worker('watermark.worker.js', { type: 'module' });

// Enviar tarea al worker
worker.postMessage({
  type: 'ADD_WATERMARK',
  payload: {
    image: imageBlob,
    text: 'CONFIDENTIAL',
    options: { baseHue: 270, hueStep: 3 }
  }
}, [imageBlob]);

// Recibir resultado
worker.onmessage = (e) => {
  if (e.data.type === 'WATERMARK_COMPLETE') {
    const watermarkedBlob = e.data.payload;
    // Usar el blob resultante
  }
};
```

## Compatibilidad

- Navegadores modernos que soporten OffscreenCanvas
- Chrome 69+
- Firefox 79+
- Edge 79+
- Safari 16.4+

## Licencia

MIT