// Videsk web components, loaded from the Videsk CDN through the import map in
// index.html (versioned and pinned with SRI by scripts/cubekit-importmap.mjs).
// Icons first, so every cubekit-icon in the page finds its graphic on upgrade.
import 'cubekit/icons/upload.js';
import 'cubekit/icons/download.js';
import 'cubekit/icons/pdf.js';
import 'cubekit/icons/lock.js';
import 'cubekit/icons/trash.js';
import 'cubekit/icons/arrow-up.js';
import 'cubekit/icon.js';
import 'cubekit/button.js';
import 'cubekit/input.js';
import 'cubekit/select.js';
import 'cubekit/switch.js';
import 'cubekit/tabs.js';
import 'cubekit/tab.js';
import 'cubekit/callout.js';
import 'cubekit/label.js';
import Notification from 'cubekit/notification.js';

const translations = {
    es: {
        pageTitle: 'IDWatermark · Demo',
        subtitle: 'Marca de agua holográfica para documentos de identidad',
        language: 'Idioma',
        settings: 'Configuración',
        preview: 'Vista previa',
        privacyTitle: 'Privado por diseño',
        privacyBody: 'Todo se procesa en tu navegador: las imágenes nunca se suben a un servidor.',
        imagesTitle: 'Imágenes',
        dropTitle: 'Arrastra, pega o selecciona imágenes',
        dropHint: 'Para una cédula: frente y reverso, en ese orden.',
        watermarkTitle: 'Marca de agua',
        watermarkText: 'Texto',
        defaultText: 'Solo para verificación de identidad',
        fontSize: 'Tamaño (px)',
        opacity: 'Opacidad (%)',
        baseHue: 'Color base (0-360)',
        hueStep: 'Paso de color',
        grayscale: 'Convertir a escala de grises',
        pageSize: 'Tamaño de página',
        imagesPerPage: 'Imágenes por página',
        orientation: 'Orientación',
        portrait: 'Vertical',
        landscape: 'Horizontal',
        generatePdf: 'Generar PDF',
        format: 'Formato',
        imagesHint: 'Descarga cada imagen desde la vista previa.',
        download: 'Descargar',
        moveUp: 'Subir',
        remove: 'Quitar',
        emptyState: 'Agrega una o más imágenes para ver el resultado.',
        noText: 'Escribe el texto de la marca de agua para ver el resultado.',
        page: 'Página {n} de {total}',
        pages: '{n} página(s)',
        images: '{n} imagen(es)',
        pdfReady: 'PDF generado',
        rejected: 'Archivos ignorados (no son imágenes)',
        processError: 'No se pudo procesar la imagen',
    },
    en: {
        pageTitle: 'IDWatermark · Demo',
        subtitle: 'Holographic watermarks for identity documents',
        language: 'Language',
        settings: 'Settings',
        preview: 'Preview',
        privacyTitle: 'Private by design',
        privacyBody: 'Everything runs in your browser: images are never uploaded to a server.',
        imagesTitle: 'Images',
        dropTitle: 'Drag, paste or select images',
        dropHint: 'For an ID card: front and back, in that order.',
        watermarkTitle: 'Watermark',
        watermarkText: 'Text',
        defaultText: 'Only for identity verification',
        fontSize: 'Size (px)',
        opacity: 'Opacity (%)',
        baseHue: 'Base color (0-360)',
        hueStep: 'Color step',
        grayscale: 'Convert to grayscale',
        pageSize: 'Page size',
        imagesPerPage: 'Images per page',
        orientation: 'Orientation',
        portrait: 'Portrait',
        landscape: 'Landscape',
        generatePdf: 'Generate PDF',
        format: 'Format',
        imagesHint: 'Download each image from the preview.',
        download: 'Download',
        moveUp: 'Move up',
        remove: 'Remove',
        emptyState: 'Add one or more images to see the result.',
        noText: 'Type the watermark text to see the result.',
        page: 'Page {n} of {total}',
        pages: '{n} page(s)',
        images: '{n} image(s)',
        pdfReady: 'PDF generated',
        rejected: 'Ignored files (not images)',
        processError: 'The image could not be processed',
    },
};

// Same values the PDF writer uses (src/pdf.js), so the preview matches the file.
const PAGE_SIZES = { A4: [595.28, 841.89], LETTER: [612, 792], LEGAL: [612, 1008] };
const MARGIN = 36;
const GAP = 18;
const FIT_DPI = 150;
// Longest side before watermarking, shared by preview, PDF and image export:
// fontSize is in pixels of the processed image, so all three must match.
const MAX_DIMENSION = 2000;

const $ = (id) => document.getElementById(id);
const els = {
    lang: $('lang'), files: $('files'), dropzone: $('dropzone'), fileList: $('fileList'),
    settings: $('settings'), text: $('text'), fontSize: $('fontSize'), opacity: $('opacity'),
    baseHue: $('baseHue'), hueStep: $('hueStep'), grayscale: $('grayscale'), output: $('output'),
    pageSize: $('pageSize'), imagesPerPage: $('imagesPerPage'), orientation: $('orientation'),
    format: $('format'), pdfButton: $('pdfButton'), preview: $('preview'), previewInfo: $('previewInfo'),
};

const state = {
    lang: 'es',
    mode: 'pdf',
    items: [],      // { id, file, thumb } in page order
    rendered: [],   // { url, width, height } watermarked previews, same order as items
    renderToken: 0,
    nextId: 1,
};

function t(key, params = {}) {
    return translations[state.lang][key].replace(/\{(\w+)\}/g, (_, name) => params[name]);
}

function notify(type, title, subtitle) {
    new Notification(title, subtitle)[type].open();
}

function formatBytes(bytes) {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function element(tag, attributes = {}, children = []) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) {
        if (value === false || value === null || value === undefined) continue;
        if (name === 'text') node.textContent = value;
        // CSSOM, not a style attribute: the page's CSP allows no inline styles.
        else if (name === 'style') Object.entries(value).forEach(([property, v]) => node.style.setProperty(property, v));
        else node.setAttribute(name, value === true ? '' : value);
    }
    node.append(...children);
    return node;
}

function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    element('a', { href: url, download: filename }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/* ---------- i18n ---------- */

function applyTranslations() {
    document.documentElement.lang = state.lang;
    document.title = t('pageTitle');
    document.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = t(node.dataset.i18n); });
    document.querySelectorAll('[data-i18n-attr]').forEach((node) => {
        node.dataset.i18nAttr.split(';').forEach((pair) => {
            const [attribute, key] = pair.split(':');
            node.setAttribute(attribute, t(key));
        });
    });
    const orientation = els.orientation.value || 'portrait';
    els.orientation.values = [
        { label: t('portrait'), value: 'portrait' },
        { label: t('landscape'), value: 'landscape' },
    ];
    els.orientation.value = orientation;
    renderFileList();
    renderPreview();
}

/* ---------- Settings ---------- */

function readSettings() {
    const int = (el, fallback) => {
        const value = parseInt(el.value, 10);
        return Number.isFinite(value) ? value : fallback;
    };
    return {
        text: (els.text.value || '').trim(),
        fontSize: Math.min(120, Math.max(6, int(els.fontSize, 32))),
        opacity: Math.min(100, Math.max(10, int(els.opacity, 60))) / 100,
        baseHue: int(els.baseHue, 270),
        hueStep: int(els.hueStep, 3),
        grayscale: Boolean(els.grayscale.checked),
        pageSize: els.pageSize.value || 'A4',
        imagesPerPage: int(els.imagesPerPage, 2),
        orientation: els.orientation.value || 'portrait',
        format: els.format.value || 'image/png',
    };
}

function createWatermarker(settings) {
    const { fontSize, opacity, baseHue, hueStep, grayscale } = settings;
    return new IDWatermark({ fontSize, opacity, baseHue, hueStep, grayscale });
}

function syncControls(settings) {
    const fit = settings.pageSize === 'fit';
    els.imagesPerPage.toggleAttribute('disabled', fit);
    els.orientation.toggleAttribute('disabled', fit);
    els.pdfButton.toggleAttribute('disabled', !state.items.length || !settings.text);
}

/* ---------- Files ---------- */

function addFiles(fileList) {
    const files = Array.from(fileList || []);
    const images = files.filter((file) => file.type.startsWith('image/'));
    const rejected = files.filter((file) => !file.type.startsWith('image/'));
    if (rejected.length) notify('warning', t('rejected'), rejected.map((file) => file.name).join(', '));
    if (!images.length) return;

    state.items.push(...images.map((file) => ({ id: state.nextId++, file, thumb: URL.createObjectURL(file) })));
    renderFileList();
    schedulePreview(0);
}

function removeItem(id) {
    const index = state.items.findIndex((item) => item.id === id);
    if (index === -1) return;
    URL.revokeObjectURL(state.items[index].thumb);
    state.items.splice(index, 1);
    renderFileList();
    schedulePreview(0);
}

function moveUp(id) {
    const index = state.items.findIndex((item) => item.id === id);
    if (index < 1) return;
    [state.items[index - 1], state.items[index]] = [state.items[index], state.items[index - 1]];
    renderFileList();
    schedulePreview(0);
}

function renderFileList() {
    els.fileList.replaceChildren(...state.items.map((item, index) => element('li', { class: 'file-item' }, [
        element('span', { class: 'file-index', text: String(index + 1) }),
        element('img', { class: 'file-thumb', src: item.thumb, alt: '' }),
        element('span', { class: 'file-meta' }, [
            element('span', { class: 'file-name', text: item.file.name, title: item.file.name }),
            element('span', { class: 'file-size', text: formatBytes(item.file.size) }),
        ]),
        element('cubekit-button', {
            size: 'sm', icon: 'arrow-up', 'aria-label': t('moveUp'), title: t('moveUp'),
            'data-action': 'up', 'data-id': item.id, disabled: index === 0,
        }),
        element('cubekit-button', {
            size: 'sm', icon: 'trash', 'aria-label': t('remove'), title: t('remove'),
            'data-action': 'remove', 'data-id': item.id,
        }),
    ])));
}

/* ---------- Preview ---------- */

let previewTimer;
function schedulePreview(delay = 300) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(updatePreview, delay);
}

// Re-renders the watermarked images. A newer call supersedes an older one
// still in flight, so typing fast never paints stale results.
async function updatePreview() {
    const token = ++state.renderToken;
    const settings = readSettings();
    syncControls(settings);

    if (!state.items.length || !settings.text) {
        state.rendered.forEach((image) => URL.revokeObjectURL(image.url));
        state.rendered = [];
        renderPreview();
        return;
    }

    const watermarker = createWatermarker(settings);
    const rendered = [];
    try {
        for (const item of state.items) {
            const canvas = await watermarker.renderWatermark(item.file, settings.text, { maxDimension: MAX_DIMENSION });
            const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
            rendered.push({ url: URL.createObjectURL(blob), width: canvas.width, height: canvas.height });
            if (token !== state.renderToken) break;
        }
    } catch (error) {
        console.error(error);
        rendered.forEach((image) => URL.revokeObjectURL(image.url));
        if (token === state.renderToken) notify('error', t('processError'), error.message);
        return;
    }

    if (token !== state.renderToken) {
        rendered.forEach((image) => URL.revokeObjectURL(image.url));
        return;
    }
    state.rendered.forEach((image) => URL.revokeObjectURL(image.url));
    state.rendered = rendered;
    renderPreview();
}

// Mirrors layoutPages() in src/pdf.js: fixed slots per page, image fitted
// (contain) and centered in its slot, margins and gap in points.
function pageLayouts(settings) {
    if (settings.pageSize === 'fit') {
        return state.rendered.map((image, index) => ({
            width: image.width * 72 / FIT_DPI + MARGIN * 2,
            height: image.height * 72 / FIT_DPI + MARGIN * 2,
            slots: [index],
        }));
    }
    const [a, b] = PAGE_SIZES[settings.pageSize.toUpperCase()];
    const landscape = settings.orientation === 'landscape';
    const perPage = Math.max(1, settings.imagesPerPage);
    const pages = [];
    for (let start = 0; start < state.rendered.length; start += perPage) {
        pages.push({
            width: landscape ? b : a,
            height: landscape ? a : b,
            slots: Array.from({ length: perPage }, (_, slot) => (start + slot < state.rendered.length ? start + slot : null)),
        });
    }
    return pages;
}

function renderPreview() {
    const settings = readSettings();
    if (!state.rendered.length) {
        const key = state.items.length && !settings.text ? 'noText' : 'emptyState';
        els.preview.replaceChildren(element('p', { class: 'empty', text: t(key) }));
        els.previewInfo.textContent = '';
        return;
    }

    if (state.mode === 'pdf') {
        const pages = pageLayouts(settings);
        els.previewInfo.textContent = t('pages', { n: pages.length });
        els.preview.replaceChildren(...pages.map((page, index) => element('figure', { class: 'page-figure' }, [
            element('div', {
                class: 'page',
                style: { '--page-w': page.width, '--page-h': page.height, '--margin': MARGIN, '--gap': GAP },
            }, [
                element('div', { class: 'sheet' }, page.slots.map((imageIndex) => element('div', { class: 'slot' },
                    imageIndex === null ? [] : [element('img', { src: state.rendered[imageIndex].url, alt: state.items[imageIndex].file.name })]))),
            ]),
            element('figcaption', { text: t('page', { n: index + 1, total: pages.length }) }),
        ])));
        return;
    }

    els.previewInfo.textContent = t('images', { n: state.rendered.length });
    els.preview.replaceChildren(...state.rendered.map((image, index) => element('figure', { class: 'image-figure' }, [
        element('img', { src: image.url, alt: state.items[index].file.name }),
        element('figcaption', {}, [
            element('span', { class: 'file-name', text: state.items[index].file.name }),
            element('cubekit-button', { size: 'sm', icon: 'download', 'data-action': 'download', 'data-index': index }, [t('download')]),
        ]),
    ])));
}

/* ---------- Output ---------- */

function baseName(name) {
    return name.replace(/\.[^.]+$/, '') || 'image';
}

async function generatePDF() {
    const settings = readSettings();
    if (!state.items.length || !settings.text) return;
    els.pdfButton.setAttribute('loading', '');
    try {
        const pdf = await createWatermarker(settings).createPDF(state.items.map((item) => item.file), settings.text, {
            pageSize: settings.pageSize,
            imagesPerPage: settings.imagesPerPage,
            orientation: settings.orientation,
            maxDimension: MAX_DIMENSION,
            title: settings.text,
        });
        download(pdf, 'watermarked.pdf');
        notify('success', t('pdfReady'), formatBytes(pdf.size));
    } catch (error) {
        console.error(error);
        notify('error', t('processError'), error.message);
    } finally {
        els.pdfButton.removeAttribute('loading');
    }
}

async function downloadImage(index, button) {
    const settings = readSettings();
    const item = state.items[index];
    if (!item) return;
    button.setAttribute('loading', '');
    try {
        const canvas = await createWatermarker(settings).renderWatermark(item.file, settings.text, { maxDimension: MAX_DIMENSION });
        const blob = await canvas.convertToBlob({ type: settings.format, quality: 0.92 });
        download(blob, `watermarked-${baseName(item.file.name)}.${settings.format === 'image/png' ? 'png' : 'jpg'}`);
    } catch (error) {
        console.error(error);
        notify('error', t('processError'), error.message);
    } finally {
        button.removeAttribute('loading');
    }
}

/* ---------- Events ---------- */

els.files.addEventListener('change', () => {
    addFiles(els.files.files);
    els.files.value = '';
});

['dragenter', 'dragover'].forEach((type) => els.dropzone.addEventListener(type, (event) => {
    event.preventDefault();
    els.dropzone.classList.add('is-dragover');
}));
['dragleave', 'drop'].forEach((type) => els.dropzone.addEventListener(type, (event) => {
    event.preventDefault();
    if (type === 'dragleave' && els.dropzone.contains(event.relatedTarget)) return;
    els.dropzone.classList.remove('is-dragover');
}));
els.dropzone.addEventListener('drop', (event) => addFiles(event.dataTransfer.files));

// Paste a screenshot or a copied image anywhere on the page.
document.addEventListener('paste', (event) => {
    const files = Array.from(event.clipboardData?.files || []).filter((file) => file.type.startsWith('image/'));
    if (files.length) addFiles(files);
});

els.fileList.addEventListener('click', (event) => {
    const button = event.target.closest('cubekit-button[data-action]');
    if (!button || button.hasAttribute('disabled')) return;
    const id = Number(button.dataset.id);
    if (button.dataset.action === 'up') moveUp(id);
    if (button.dataset.action === 'remove') removeItem(id);
});

els.preview.addEventListener('click', (event) => {
    const button = event.target.closest('cubekit-button[data-action="download"]');
    if (button && !button.hasAttribute('loading')) downloadImage(Number(button.dataset.index), button);
});

// The fields emit input/change only for user actions, and they bubble.
// Page layout and export format only change how the rendered images are
// shown or saved, so they skip the re-render.
const layoutFields = [els.files, els.pageSize, els.imagesPerPage, els.orientation, els.format];
els.settings.addEventListener('input', (event) => {
    if (layoutFields.includes(event.target)) return;
    schedulePreview();
});
els.settings.addEventListener('change', (event) => {
    if (event.target === els.files) return;
    if ([els.pageSize, els.imagesPerPage, els.orientation].includes(event.target)) {
        syncControls(readSettings());
        renderPreview();
    }
});

els.output.addEventListener('toggle', () => {
    // `open` is a property of cubekit-tab (its inner <details>), not an attribute.
    const open = [...els.output.children].find((tab) => tab.open);
    if (!open || open.dataset.mode === state.mode) return;
    state.mode = open.dataset.mode;
    renderPreview();
});

els.pdfButton.addEventListener('click', () => {
    if (!els.pdfButton.hasAttribute('disabled')) generatePDF();
});

els.lang.addEventListener('change', () => {
    const previousDefault = t('defaultText');
    state.lang = els.lang.value === 'en' ? 'en' : 'es';
    if (els.text.value === previousDefault) els.text.value = t('defaultText');
    applyTranslations();
    schedulePreview(0);
});

/* ---------- Start ---------- */

els.text.value = t('defaultText');
applyTranslations();
syncControls(readSettings());
