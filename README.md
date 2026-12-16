# IDWatermark

A modern library for creating holographic watermarks in images using OffscreenCanvas. Perfect for document protection, digital certificates, or any image requiring a holographic watermark effect.

Spanish: [Read here](docs/es.md).

## Features

- ✨ Customizable holographic effects
- 🎨 Full control over colors and gradients
- 🖼️ Support for multiple image formats
- 🚀 Optimized performance with OffscreenCanvas
- 👷 Web Workers compatible
- 🔄 Asynchronous processing

![watermark-id](example.png)

## Installation

```bash
npm install @videsk/id-watermark
```

## Basic Usage

```javascript
import IDWatermark from '@videsk/id-watermark';

const watermarker = new IDWatermark();

// Process an image
const imageBlob = await fetch('image.jpg').then(r => r.blob());
const watermarkedBlob = await watermarker.addWatermark(imageBlob, 'CONFIDENTIAL');
```

## Configuration

The library accepts the following configuration options:

```javascript
const watermarker = new IDWatermark({
  fontSize: 12,          // Font size
  fontFamily: 'Courier New', // Font family
  opacity: 1,           // Watermark opacity (0-1)
  baseHue: 270,         // Base color (0-360)
  hueStep: 3,           // Color increment between characters
  grayscale: false,     // Convert image to grayscale
  bitmapOptions: {}     // Options for createImageBitmap
});
```

## Understanding Hue Values

The holographic effect is based on HSL (Hue, Saturation, Lightness) color space manipulation. The `hue` parameter determines the base color and its progression:

### baseHue (0-360)

The `baseHue` value represents the initial color in the chromatic circle:

- 0/360: Red
- 60: Yellow
- 120: Green
- 180: Cyan
- 240: Blue
- 270: Violet (default value)
- 300: Magenta

### hueStep

The `hueStep` controls how much the color changes between consecutive characters:

- Low values (1-5): Smooth and gradual changes
- Medium values (5-15): Moderate rainbow effect
- High values (15+): Dramatic color changes

### Combination Examples

```javascript
// Subtle holographic effect in violet tones
const subtleHolographic = new IDWatermark({
  baseHue: 270,
  hueStep: 3
});

// Vibrant rainbow effect
const rainbowEffect = new IDWatermark({
  baseHue: 0,
  hueStep: 15
});

// Blue monochromatic effect
const blueMonochrome = new IDWatermark({
  baseHue: 240,
  hueStep: 1
});
```

## API

### Main Methods

#### `addWatermark(imageInput, watermarkText, encodeOptions)`

Adds a watermark to an image.

```javascript
const result = await watermarker.addWatermark(
  imageBlob,
  'CONFIDENTIAL',
  { type: 'image/jpeg', quality: 0.9 }
);
```

##### Parameters
- `imageInput`: File | Blob | ImageData | ImageBitmap | OffscreenCanvas | VideoFrame | HTMLImageElement
- `watermarkText`: string
- `encodeOptions`: Object (optional)
  - `type`: string (e.g., 'image/jpeg', 'image/png')
  - `quality`: number (0-1)

#### `createPDF(images, watermarkText, options)`

Watermarks one or more images and returns a single PDF `Blob`, entirely in the browser (no server, no extra dependencies). Typical use: front and back of an ID card on one A4 page.

```javascript
const pdf = await watermarker.createPDF(
  [frontFile, backFile],
  'ONLY FOR KYC VERIFICATION',
  { pageSize: 'A4', imagesPerPage: 2, title: 'ID card' }
);
```

The watermark is burned into the pixels before embedding, and only the watermarked JPEG goes into the PDF: there is no separate watermark layer that a PDF editor could remove, and the original file (including its EXIF metadata, e.g. GPS) never reaches the document.

##### Parameters
- `images`: an image or an array of images (same types as `addWatermark`), in page order
- `watermarkText`: string
- `options`: Object (optional)
  - `pageSize`: `'A4'` (default) | `'Letter'` | `'Legal'` | `'fit'` | `[width, height]` in points (72pt = 1 inch). `'fit'` makes each page the size of its image
  - `orientation`: `'portrait'` (default) | `'landscape'`
  - `imagesPerPage`: number of images stacked vertically per page (default `1`, use `2` for front/back)
  - `margin`: page margin in points (default `36`)
  - `gap`: space between images on the same page, in points (default `18`)
  - `dpi`: only for `'fit'`, pixels per inch used to size each page (default `150`)
  - `maxDimension`: longest side in pixels before watermarking (default `2000`, `0` keeps the original size)
  - `quality`: JPEG quality of the embedded images, 0-1 (default `0.92`)
  - `title`, `author`, `subject`: PDF metadata

> `fontSize` is in pixels of the processed image, so the watermark density depends on `maxDimension`.

### Configurable Properties

All properties can be modified at runtime:

```javascript
watermarker.fontSize = 24;
watermarker.opacity = 0.7;
watermarker.baseHue = 180;
```

## Demo

`public/` holds a demo built with Videsk's web components: upload images (e.g. both sides of an ID card), tune the watermark with a live preview of the PDF pages, and download the PDF or the watermarked images. Everything runs in the browser.

```bash
npm run dev   # builds public/bundle.js in watch mode and serves public/ on http://localhost:8080
```

The components are loaded from the Videsk CDN, pinned to a version, with Subresource Integrity for every module: since the page handles ID documents, a modified CDN file is blocked instead of running. To move to another release, regenerate the pinned block in `public/index.html` (it checks every file against the release's `sri.json`):

```bash
npm run cubekit:pin -- 2.5.0
```

### Deploy

`public/` is a static site. On Cloudflare Pages (or any static host that reads a `_headers` file):

- Build command: `npm run build:demo`
- Build output directory: `public`
- Environment variable: `NODE_VERSION=22`

`build:demo` builds the library, copies the bundle to `public/bundle.js` and writes the hash of the inline import map into the Content-Security-Policy of `public/_headers`. That CSP allows no connections and no inline script besides the import map, and enforces Trusted Types, so the page has no way to send the images anywhere.

## Web Workers Usage (Conceptual Example)

```javascript
// main.js
const worker = new Worker('watermark.worker.js', { type: 'module' });

// Send task to worker
worker.postMessage({
  type: 'ADD_WATERMARK',
  payload: {
    image: imageBlob,
    text: 'CONFIDENTIAL',
    options: { baseHue: 270, hueStep: 3 }
  }
}, [imageBlob]);

// Receive result
worker.onmessage = (e) => {
  if (e.data.type === 'WATERMARK_COMPLETE') {
    const watermarkedBlob = e.data.payload;
    // Use the resulting blob
  }
};
```

## Browser Compatibility

- Modern browsers with OffscreenCanvas support
- Chrome 69+
- Firefox 79+
- Edge 79+
- Safari 16.4+

## License

MIT