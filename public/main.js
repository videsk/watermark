const translations = {
    es: {
        title: 'Demo Watermark SDK',
        selectImage: 'Seleccionar Imágenes',
        selectImageHint: 'Para una cédula: selecciona frente y reverso, en ese orden.',
        pdfOptions: 'Opciones PDF',
        pageSize: 'Tamaño de página',
        imagesPerPage: 'Imágenes por página',
        generatePdf: 'Generar PDF',
        downloadPdf: 'Descargar PDF',
        watermarkText: 'Texto de Marca de Agua',
        fontSize: 'Tamaño de Fuente (px)',
        opacity: 'Opacidad',
        baseColor: 'Color Base (Hue 0-360)',
        colorStep: 'Paso de Color',
        originalImage: 'Imagen Original',
        result: 'Resultado',
        applyWatermark: 'Aplicar Marca de Agua',
        downloadImage: 'Descargar Imagen',
        placeholder: 'CONFIDENCIAL',
        errorMessage: 'Por favor selecciona al menos una imagen y escribe el texto de la marca de agua',
        processError: 'Error al procesar la imagen'
    },
    en: {
        title: 'Watermark SDK Demo',
        selectImage: 'Select Images',
        selectImageHint: 'For an ID card: select front and back, in that order.',
        pdfOptions: 'PDF Options',
        pageSize: 'Page size',
        imagesPerPage: 'Images per page',
        generatePdf: 'Generate PDF',
        downloadPdf: 'Download PDF',
        watermarkText: 'Watermark Text',
        fontSize: 'Font Size (px)',
        opacity: 'Opacity',
        baseColor: 'Base Color (Hue 0-360)',
        colorStep: 'Color Step',
        originalImage: 'Original Image',
        result: 'Result',
        applyWatermark: 'Apply Watermark',
        downloadImage: 'Download Image',
        placeholder: 'CONFIDENTIAL',
        errorMessage: 'Please select at least one image and enter watermark text',
        processError: 'Error processing image'
    }
};

let currentLang = 'es';

function changeLang(lang) {
    currentLang = lang;
    updateTexts();
}

function updateTexts() {
    const texts = translations[currentLang];
    document.title = texts.title;
    document.querySelector('h1').textContent = texts.title;
    document.querySelectorAll('[data-i18n]').forEach(element => {
        const key = element.getAttribute('data-i18n');
        if (element.tagName === 'INPUT' && element.getAttribute('placeholder')) {
            element.placeholder = texts[key];
        } else {
            element.textContent = texts[key];
        }
    });
}

const form = document.getElementById('watermarkForm');
const imageInput = document.getElementById('imageInput');
const watermarkText = document.getElementById('watermarkText');
const preview = document.getElementById('preview');
const downloadBtn = document.getElementById('downloadBtn');
const originalPreview = document.getElementById('originalPreview');
const langSelector = document.getElementById('langSelector');
const pdfBtn = document.getElementById('pdfBtn');
const downloadPdfBtn = document.getElementById('downloadPdfBtn');

function createWatermarker() {
    return new IDWatermark({
        fontSize: document.getElementById('fontSize').value,
        opacity: parseFloat(document.getElementById('opacity').value),
        baseHue: parseInt(document.getElementById('baseHue').value),
        hueStep: parseInt(document.getElementById('hueStep').value)
    });
}

function revokeHref(link) {
    if (link.href.startsWith('blob:')) URL.revokeObjectURL(link.href);
}

// Cambio de idioma
langSelector.addEventListener('change', (e) => {
    changeLang(e.target.value);
});

imageInput.addEventListener('change', (e) => {
    originalPreview.querySelectorAll('img').forEach((img) => URL.revokeObjectURL(img.src));
    originalPreview.replaceChildren(...Array.from(e.target.files).map((file) => {
        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        img.alt = file.name;
        img.className = 'max-w-full h-auto border rounded-lg';
        return img;
    }));
    downloadPdfBtn.classList.add('hidden');
});

pdfBtn.addEventListener('click', async () => {
    const files = Array.from(imageInput.files);
    if (!files.length || !watermarkText.value) {
        alert(translations[currentLang].errorMessage);
        return;
    }

    pdfBtn.disabled = true;
    try {
        const pdf = await createWatermarker().createPDF(files, watermarkText.value, {
            pageSize: document.getElementById('pageSize').value,
            imagesPerPage: parseInt(document.getElementById('imagesPerPage').value),
            title: watermarkText.value,
        });
        revokeHref(downloadPdfBtn);
        downloadPdfBtn.href = URL.createObjectURL(pdf);
        downloadPdfBtn.classList.remove('hidden');
    } catch (error) {
        console.error('Error al generar el PDF:', error);
        alert(translations[currentLang].processError);
    } finally {
        pdfBtn.disabled = false;
    }
});

form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const file = imageInput.files[0];
    if (!file || !watermarkText.value) {
        alert(translations[currentLang].errorMessage);
        return;
    }

    try {
        const result = await createWatermarker().addWatermark(file, watermarkText.value);
        revokeHref(downloadBtn);
        const url = URL.createObjectURL(result);

        preview.src = url;
        preview.classList.remove('hidden');
        downloadBtn.classList.remove('hidden');
        downloadBtn.href = url;
        downloadBtn.download = `watermarked-${file.name}`;
    } catch (error) {
        console.error('Error al procesar la imagen:', error);
        alert(translations[currentLang].processError);
    }
});

updateTexts();