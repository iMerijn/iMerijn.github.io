// Eén set grenzen en één upload per gekozen bestand, voor inzenden en bewerken.
const ParelMedia = (() => {
    const limits = {
        image: { mb: 10, icon: '📷', action: 'Foto uploaden…' },
        video: { mb: 50, icon: '🎬', action: 'Video uploaden…' },
        audio: { mb: 20, icon: '🎧', action: 'Audio uploaden…' }
    };
    const uploaded = new WeakMap();
    const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' });
    const date = (value = new Date()) => calendar.format(value);

    function check(file) {
        const kind = /^(image|video|audio)\/.+/.exec(file.type)?.[1];
        if (!kind || !file.size) return { error: 'Kies een foto, video of audiofragment.' };
        const { mb, icon, action } = limits[kind];
        if (file.size > mb * 1024 * 1024) return { error: `Bestand is te groot (max. ${mb} MB).` };
        return { kind, icon, action };
    }

    async function upload(file, wrap, bar) {
        const { error, kind } = check(file);
        if (error) throw new Error(error);
        if (uploaded.has(file)) return uploaded.get(file);
        if (typeof CONFIG === 'undefined' || !CONFIG.cloudinaryCloudName || !CONFIG.cloudinaryUploadPreset)
            throw new Error('Bestanden uploaden is nu niet beschikbaar.');
        wrap.style.display = 'block';
        bar.style.width = '5%';
        // Cloudinary levert audio via dezelfde route als video.
        const type = kind === 'image' ? 'image' : 'video';
        const url = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CONFIG.cloudinaryCloudName)}/${type}/upload`;
        const body = new FormData();
        body.append('file', file);
        body.append('upload_preset', CONFIG.cloudinaryUploadPreset);
        const result = await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('POST', url);
            xhr.responseType = 'json';
            xhr.timeout = 120000;
            xhr.ontimeout = xhr.onabort = xhr.onerror = () => reject(new Error('Upload afgebroken. Probeer het opnieuw.'));
            xhr.upload.onprogress = e => {
                if (e.lengthComputable && e.total) bar.style.width = Math.round(5 + e.loaded / e.total * 90) + '%';
            };
            xhr.onload = () => {
                const src = xhr.response?.secure_url;
                const prefix = `https://res.cloudinary.com/${CONFIG.cloudinaryCloudName}/${type}/upload/`;
                if (xhr.status === 200 && typeof src === 'string' && src.startsWith(prefix) && src.length <= 2000) {
                    bar.style.width = '100%';
                    resolve(src);
                } else reject(new Error('Upload mislukt. Controleer het bestand en probeer het opnieuw.'));
            };
            xhr.send(body);
        });
        // Als alleen de database tijdelijk hapert, gebruik dan dezelfde bijlage.
        uploaded.set(file, result);
        return result;
    }
    return { check, upload, date };
})();
