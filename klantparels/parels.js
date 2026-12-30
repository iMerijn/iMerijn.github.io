// Via het overzicht binnengekomen? Dan gaat Terug daar ook weer heen.
try {
    const ref = new URL(document.referrer);
    if (ref.origin === location.origin && ref.pathname.startsWith('/overzicht')) {
        document.querySelector('a.back-link').href = '/overzicht/';
    }
} catch (e) {}

// ── Firebase init ──────────────────────────────────────────────────────
const FIREBASE_CONFIG = {
    apiKey:            "AIzaSyBm136XADZqyBL6wgUMjlNKyTL255DSSFw",
    authDomain:        "dnssec-cs.firebaseapp.com",
    projectId:         "dnssec-cs",
    storageBucket:     "dnssec-cs.firebasestorage.app",
    messagingSenderId: "124601509536",
    appId:             "1:124601509536:web:93a2023a9077cfe235cbc5"
};

let db;
try {
    firebase.initializeApp(FIREBASE_CONFIG);
    db = firebase.firestore();
} catch { /* startWall toont de melding met de knop voor opnieuw laden. */ }
const COLLECTION = 'klantenservice-quotes';

// ── State ──────────────────────────────────────────────────────────────
let selectedFile = null;
let previewUrl = null;
let mediaKind = null;   // 'image' | 'video' | 'audio'
let unsubscribe = null;
let allDocs = [];
let filterState = { sort: 'newest', type: 'all', period: 'all', category: 'all' };

// ── Toast ──────────────────────────────────────────────────────────────
let toastTimer = null;

function showToast(msg, duration = 3000) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), duration);
}

// ── Modal helpers ──────────────────────────────────────────────────────
function openModal(id) {
    document.getElementById(id).showModal();
}

function closeModal(id) {
    document.getElementById(id).close();
}

function closeOnOverlay(e, id) {
    if (e.target === document.getElementById(id)) closeModal(id);
}

document.getElementById('lightbox').addEventListener('close', () => {
    if (document.getElementById('lightbox').open) return;
    document.querySelectorAll('#lightbox img, #lightbox video').forEach(media => {
        media.pause?.();
        media.remove();
    });
});
document.getElementById('add-modal').addEventListener('close', () => {
    if (document.getElementById('add-modal').open) return;
    document.querySelectorAll('#photo-preview video, #photo-preview audio').forEach(media => media.pause());
    if (location.hash === '#toevoegen') history.replaceState(null, '', location.pathname + location.search);
});

function openLightbox(url, type) {
    const inner = document.getElementById('lightbox-inner');
    // Verwijder vorige content, maar bewaar de sluitknop
    const closeBtn = inner.querySelector('.lightbox-close');
    inner.innerHTML = '';
    inner.appendChild(closeBtn);

    if (type === 'video') {
        const vid = document.createElement('video');
        vid.src      = url;
        vid.controls = true;
        vid.autoplay = false;
        vid.setAttribute('playsinline', '');
        inner.appendChild(vid);
    } else {
        const img = document.createElement('img');
        img.src = url;
        img.alt = 'Vergroot';
        inner.appendChild(img);
    }

    openModal('lightbox');
}

function closeLightbox() {
    closeModal('lightbox');
}

function onLightboxClick(e) {
    // Sluit als er buiten de inner (op de overlay) geklikt wordt
    if (e.target === document.getElementById('lightbox')) closeLightbox();
}

// ── Add quote modal ────────────────────────────────────────────────────
const resetPrivacy = PublicText.bind(document.getElementById('pearl-privacy'),
    document.getElementById('input-quote'), document.getElementById('input-customer'));

function openAddModal() {
    if (!db) return;
    const dateEl = document.getElementById('input-date');
    dateEl.max = ParelMedia.date();
    openModal('add-modal');
}

function clearMsg() {
    document.getElementById('form-msg').style.display = 'none';
}

function showFormMsg(text, type) {
    const el = document.getElementById('form-msg');
    el.textContent = text;
    el.className = 'form-msg ' + type;
    el.style.display = 'block';
}

// ── Media handling ─────────────────────────────────────────────────────
function onMediaSelected(e) {
    const file = e.target.files[0];
    if (!file) return;
    removePhoto();
    clearMsg();
    const { error, kind, icon } = ParelMedia.check(file);
    if (error) return showFormMsg(error, 'error');
    selectedFile = file;
    previewUrl = URL.createObjectURL(file);
    mediaKind = kind;

    const imgEl   = document.getElementById('photo-preview-img');
    const videoEl = document.getElementById('video-preview-el');
    const audioEl = document.getElementById('audio-preview-el');

    const preview = { image: imgEl, video: videoEl, audio: audioEl }[kind];
    for (const element of [imgEl, videoEl, audioEl]) element.style.display = element === preview ? 'block' : 'none';
    preview.src = previewUrl;
    document.getElementById('upload-icon').textContent = icon;

    document.getElementById('photo-preview').style.display = 'block';
    document.getElementById('upload-label').textContent    = file.name;
    // "Gezicht blurren?" alleen relevant bij beeld (foto/video), niet bij audio
    document.getElementById('face-check').classList.toggle('show', kind !== 'audio');
}

function removePhoto() {
    selectedFile      = null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
    mediaKind         = null;

    document.getElementById('input-photo').value             = '';
    document.getElementById('photo-preview').style.display   = 'none';
    document.getElementById('photo-preview-img').removeAttribute('src');
    document.getElementById('photo-preview-img').style.display = 'block';
    const videoEl = document.getElementById('video-preview-el');
    videoEl.pause();
    videoEl.removeAttribute('src');
    videoEl.style.display = 'none';
    const audioEl = document.getElementById('audio-preview-el');
    audioEl.pause();
    audioEl.removeAttribute('src');
    audioEl.style.display = 'none';
    document.getElementById('upload-icon').textContent   = '📷';
    document.getElementById('upload-label').textContent  = 'Klik om een foto, video of audiofragment te kiezen';
    document.getElementById('upload-progress').style.display = 'none';
    document.getElementById('upload-progress-bar').style.width = '0%';
    document.getElementById('face-check').classList.remove('show');
    document.getElementById('input-face-visible').checked = false;
}

// ── Submit ─────────────────────────────────────────────────────────────
async function submitQuote() {
    const quote    = document.getElementById('input-quote').value.trim();
    const customer = document.getElementById('input-customer').value.trim();
    const category = document.getElementById('input-category').value;
    const dateVal  = document.getElementById('input-date').value; // 'YYYY-MM-DD' of leeg

    if (!quote)    { showFormMsg('Vul een quote in.', 'error'); return; }
    if (!category) { showFormMsg('Kies een categorie.', 'error'); return; }

    const btn = document.getElementById('submit-btn');
    if (!db || btn.disabled) return;
    if (!document.getElementById('input-date').reportValidity()) return;
    const fields = document.querySelectorAll('#add-modal input, #add-modal textarea, #add-modal select, .photo-preview-remove');
    fields.forEach(node => node.disabled = true);
    btn.disabled = true;
    btn.textContent = 'Bezig…';
    clearMsg();

    let uploading = !!selectedFile;
    try {
        let imageUrl = null;
        if (selectedFile) {
            btn.textContent = ParelMedia.check(selectedFile).action;
            imageUrl = await ParelMedia.upload(selectedFile,
                document.getElementById('upload-progress'), document.getElementById('upload-progress-bar'));
            uploading = false;
            btn.textContent = 'Opslaan…';
        }

        // Een gekozen kalenderdag mag niet door de tijdzone van de indiener verschuiven.
        const timestamp = dateVal && dateVal !== ParelMedia.date()
            ? firebase.firestore.Timestamp.fromDate(new Date(dateVal + 'T12:00:00Z'))
            : firebase.firestore.FieldValue.serverTimestamp();

        const doc = { quote, timestamp };
        if (customer)  doc.customerName = customer;
        if (category)  doc.category     = category;
        if (imageUrl) {
            doc.imageUrl   = imageUrl;
            doc.mediaType  = mediaKind || 'image';
            // Indiener gaf aan dat er een gezicht in beeld staat → blur meteen aan.
            // Admin kan dit later alsnog uitzetten in het beheerpaneel.
            if (mediaKind !== 'audio' && document.getElementById('input-face-visible').checked) {
                doc.blurFaces = true;
            }
        }

        await db.collection(COLLECTION).add(doc);

        for (const id of ['input-quote','input-customer','input-category']) document.getElementById(id).value = '';
        document.getElementById('input-date').value = '';
        removePhoto();
        closeModal('add-modal');
        showToast('Je klantparel is toegevoegd!');
    } catch (err) {
        const message = uploading ? err.message : err.code === 'permission-denied' ?
            'De inzending is geweigerd. Controleer de velden en de bijlage of vraag het beheerteam om hulp.' :
            'Opslaan is niet gelukt. Controleer je verbinding en probeer het opnieuw.';
        showFormMsg(message, 'error');
        if (!document.getElementById('add-modal').open) showToast(message);
    } finally {
        fields.forEach(node => node.disabled = false);
        btn.disabled = false;
        btn.textContent = 'Indienen';
    }
}

// ── Render card ────────────────────────────────────────────────────────
function formatDate(ts) {
    if (!ts) return '';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'short', year: 'numeric' });
}

// True als de klantparel in de afgelopen 24 uur is toegevoegd
function isAddedWithin24h(ts) {
    if (!ts) return false;
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    const age = Date.now() - d.getTime();
    return age >= 0 && age < 24 * 60 * 60 * 1000;
}

function escapeHtml(str) {
    return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
              .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// Gebruikt Named Transformation 't_blur_faces' (werkt op gratis Cloudinary-plan)
// Maak deze aan in Cloudinary: Transformations → Named Transformations
//   Name: blur_faces  |  Transformation: e_blur_faces
function applyBlur(url) {
    try {
        const media = new URL(url);
        if (media.origin !== 'https://res.cloudinary.com' || !media.pathname.includes('/upload/')) return '';
        media.pathname = media.pathname.replace('/upload/', '/upload/t_blur_faces/');
        return media.href;
    } catch { return ''; }
}

// ── Vertaling ──────────────────────────────────────────────────────────
// Lichte client-side taalherkenning op basis van veelvoorkomende functiewoorden.
// Niet perfect, maar genoeg om duidelijk anderstalige parels te markeren.
const DUTCH_WORDS = new Set(('het een en ik je jij niet dat op te met voor maar ook ' +
    'zijn heeft hebben heb wordt worden deze naar zou gewoon echt even nog wel waarom ' +
    'omdat want mij mijn jou jouw onze kunnen moet mag nee daar toen uit aan hoe wij hun ' +
    'ons niets niks ben bent eens hoor').split(' '));

const LANG_WORDS = {
    de: ['ich','nicht','dass','und','ist','für','eine','ein','wird','wann','warum','sehr',
         'auch','bekomme','endlich','dieser','diese','vielleicht','sind','kann','oder',
         'schon','immer','weil','gibt','keine','möchte','müssen','über','wegen','jetzt',
         'mich','mir','dich','dir','euch','dem','wir'],
    en: ['the','this','what','when','why','your','would','answer','please','with','that',
         'they','them','there','because','really','get','still','never','you','are','have',
         'has','my'],
    fr: ['les','des','une','est','ne','pas','pour','quand','pourquoi','avec','très','aussi',
         'vous','nous','parce','votre','mais','cette'],
    es: ['por','que','cuando','porque','con','muy','también','pero','los','las','una','uno',
         'usted','está'],
    it: ['perché','molto','anche','gli','della','sono','questo','quando','perche','sei']
};

function detectLang(text) {
    const words = (String(text || '').toLowerCase().match(/[a-zà-ÿ]+/g) || []);
    const dutch = words.filter(w => DUTCH_WORDS.has(w)).length;
    let best = null, bestScore = 0;
    for (const [lang, list] of Object.entries(LANG_WORDS)) {
        const set = new Set(list);
        const score = words.filter(w => set.has(w)).length;
        if (score > bestScore) { bestScore = score; best = lang; }
    }
    const hasEszett = /ß/.test(String(text || ''));
    const nonDutch = words.length >= 3 &&
        (hasEszett || (bestScore >= 2 && bestScore > dutch));
    return { nonDutch, lang: hasEszett ? 'de' : best };
}

function looksNonDutch(text) {
    return detectLang(text).nonDutch;
}

// Laat de lezer vooraf de tekst en één dienst kiezen. Bij een fout gaat de
// inhoud nooit stilzwijgend naar een tweede dienst.
const translationCache = Object.create(null);
const translateDialog = document.getElementById('translation-dialog');
const translateStatus = document.getElementById('translation-status');
const sendTo = [...translateDialog.querySelectorAll('[data-provider]')];
let translating;

async function translateToDutch(provider, text, signal) {
    const google = provider === 'google';
    const url = google ? new URL('https://translate.googleapis.com/translate_a/single') :
        new URL('https://api.mymemory.translated.net/get');
    url.search = new URLSearchParams(google ?
        { client: 'gtx', sl: 'auto', tl: 'nl', dt: 't', q: text } :
        { langpair: (detectLang(text).lang || 'en') + '|nl', q: text });
    const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
    if (!res.ok) throw Error('Geen antwoord');
    const data = await res.json();
    const result = google ? data[0]?.map(segment => segment[0]).join('') :
        Number(data.responseStatus) === 200 && data.responseData?.translatedText;
    if (typeof result === 'string' && result.trim()) return result;
    throw Error('Geen vertaling');
}

function toggleTranslation(id) {
    const button = document.getElementById('tbtn-' + id);
    const quote = document.getElementById('quote-' + id);
    if (!button || !quote) return;
    if (button.dataset.state === 'translated') {
        quote.textContent = quote.dataset.orig;
        quote.classList.remove('is-translated');
        button.textContent = '🌐 Vertaal naar Nederlands';
        button.dataset.state = 'original';
        return;
    }
    const show = text => {
        quote.textContent = text;
        quote.classList.add('is-translated');
        button.textContent = '↩ Toon origineel';
        button.dataset.state = 'translated';
    };
    if (translationCache[id]) return show(translationCache[id]);
    const preview = PublicText.check(quote.dataset.orig);
    document.getElementById('translation-preview').textContent = preview.text;
    document.getElementById('translation-privacy').hidden = !preview.labels.length;
    translateStatus.textContent = '';
    translating = { id, quote, show, text: preview.text };
    sendTo.forEach(btn => btn.disabled = false);
    translateDialog.showModal();
}

translateDialog.addEventListener('close', () => {
    if (translateDialog.open) return;
    translating?.controller?.abort();
    translating = null;
    document.getElementById('translation-preview').textContent = '';
});
for (const button of sendTo) button.onclick = async () => {
    const job = translating;
    if (!job || button.disabled) return;
    if (!job.quote.isConnected) {
        translateDialog.close();
        return showToast('De parel is gewijzigd. Open de vertaling opnieuw.');
    }
    const controller = job.controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    sendTo.forEach(btn => btn.disabled = true);
    translateStatus.textContent = 'Vertalen…';
    try {
        const text = await translateToDutch(button.dataset.provider, job.text, controller.signal);
        if (!translateDialog.open || job !== translating) return;
        translateDialog.close();
        if (!job.quote.isConnected) return showToast('Deze parel is intussen gewijzigd.');
        translationCache[job.id] = text;
        job.show(text);
    } catch {
        if (translateDialog.open && job === translating) {
            translateStatus.textContent = 'Vertalen is niet gelukt. Probeer het opnieuw of kies een andere dienst.';
        }
    } finally {
        clearTimeout(timer);
        if (job === translating) sendTo.forEach(btn => btn.disabled = false);
    }
};

function renderMedia(card, data) {
    if (!data.imageUrl) return;
    const container = document.createElement('div');
    card.append(container);
    const unavailable = () => {
        container.className = 'unavailable';
        container.textContent = 'Deze bijlage is niet beschikbaar.';
    };
    // Toon bij een mislukte gezichtsvervaging nooit alsnog het origineel.
    const url = data.blurFaces ? applyBlur(data.imageUrl) : data.imageUrl;
    if (!/^https:\/\//i.test(url)) return unavailable();
    const kind = ['video', 'audio'].includes(data.mediaType) ? data.mediaType : 'image';
    const media = document.createElement(kind === 'image' ? 'img' : kind);
    media.addEventListener('error', unavailable, { once: true });
    container.className = kind === 'image' ? 'photo-wrap' : kind + '-wrap';
    if (kind === 'image') {
        media.alt = 'Foto bij de klantparel';
        media.loading = 'lazy';
        const zoom = document.createElement('button');
        zoom.setAttribute('aria-label', 'Foto vergroten');
        zoom.className = 'zoom';
        zoom.onclick = () => openLightbox(url, kind);
        zoom.append(media);
        container.append(zoom);
    } else {
        media.preload = 'none';
        media.controls = true;
        media.playsInline = true;
        container.append(media);
        if (kind === 'video') {
            const zoom = document.createElement('button');
            zoom.className = 'large-video';
            zoom.textContent = 'Video vergroten';
            zoom.onclick = () => { media.pause(); openLightbox(url, kind); };
            container.append(zoom);
        }
    }
    media.src = url;
}

function buildCard(id, data) {
    const card = document.createElement('article');
    const key = escapeHtml(id);
    card.className = 'card ' + (data.imageUrl ? 'has-' + (['video', 'audio'].includes(data.mediaType) ? data.mediaType : 'photo') : 'text-only');
    card.dataset.id = id;
    card.innerHTML = '<div class="crown-banner" hidden>🐐 GOAT</div>';
    renderMedia(card, data);
    // Geen tekst, bestandsadres of document-id in uitvoerbare code opnemen.
    card.insertAdjacentHTML('beforeend', `
        <div class="card-body">
            <div class="category">
                <span>${escapeHtml(data.category || 'Overig')}</span>
                <span class="new" hidden>Nieuw</span>
                <button class="share" aria-label="Link naar deze parel kopiëren" title="Link kopiëren"></button>
                <button class="save" aria-label="Parel bewaren" title="Bewaren"></button>
            </div>
            <p class="card-quote" id="quote-${key}">${escapeHtml(data.quote)}</p>
            ${looksNonDutch(data.quote) ? `<button class="translate-btn" id="tbtn-${key}" data-state="original">🌐 Vertaal naar Nederlands</button>` : ''}
            <div class="card-meta">
                <div class="card-meta-left">
                    <span class="card-customer">${escapeHtml(data.customerName)}</span>
                    <span class="card-date">${formatDate(data.timestamp)}</span>
                </div>
                <div class="card-actions">
                    <button class="vote-btn"></button>
                    <button class="comment-toggle-btn" id="ctoggle-${key}" aria-label="Reactie schrijven" aria-expanded="false" title="Reageren">💬</button>
                </div>
            </div>
        </div>
        <div class="comment-section" id="comments-${key}">
            <div class="comment-list" id="comment-list-${key}">
                <div class="comment-loading">Reacties ophalen…</div>
            </div>
            <div class="comment-form" id="comment-form-${key}" style="display:none">
                <div class="comment-form-row">
                    <input class="comment-input comment-name-input" id="cname-${key}" placeholder="Jouw naam" aria-label="Jouw naam" maxlength="50">
                    <input class="comment-input comment-text-input" id="ctext-${key}" placeholder="Schrijf een reactie…" aria-label="Reactie" maxlength="280">
                    <button class="comment-submit-btn rainbow-border" aria-label="Reactie plaatsen" title="Plaatsen">↵</button>
                </div>
                <label class="remember-name"><input type="checkbox"> Naam onthouden op dit apparaat</label>
                <div class="comment-privacy" hidden></div>
                <div class="comment-form-msg" id="cmsg-${key}" role="status"></div>
            </div>
        </div>`);

    card.querySelector('.card-quote').dataset.orig = data.quote;
    const translate = card.querySelector('.translate-btn');
    if (translate) translate.onclick = () => toggleTranslation(id);
    const save = card.querySelector('.save');
    save.append(DnsSite.icon('bookmark'));
    save.onclick = () => {
        const added = saved.toggle(id);
        showToast(!saved.persistent ? 'Alleen bewaard zolang de pagina open is.' : added ? 'Bewaard in deze browser.' : 'Uit Bewaard gehaald.');
        if (card.hidden || !card.isConnected) savedButton.focus();
    };
    const share = card.querySelector('.share');
    share.append(DnsSite.icon('link'));
    share.onclick = async () => {
        const url = new URL('/klantparels/#parel=' + encodeURIComponent(id), location.origin);
        if (await DnsSite.copy(url.href)) showToast('Link gekopieerd.');
    };
    card.querySelector('.vote-btn').onclick = () => voteQuote(id);
    card.querySelector('.comment-toggle-btn').onclick = () => toggleComments(id);
    card.querySelector('.comment-submit-btn').onclick = () => submitComment(id);
    card.querySelector('.comment-form').onkeydown = event => {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        if (event.target.matches('.comment-name-input')) card.querySelector('.comment-text-input').focus();
        else if (event.target.matches('.comment-text-input')) submitComment(id);
        else event.target.click();
    };
    return card;
}

function updateCard(card, data, top, voted) {
    const isNew = isAddedWithin24h(data.timestamp);
    const stamp = [isNew, top, voted, data.votes, voting, saved.has(card.dataset.id)].join('/');
    if (card.stamp === stamp) return;
    card.stamp = stamp;
    card.classList.toggle('top-voted', top);
    card.classList.toggle('is-new', isNew);
    card.querySelector('.crown-banner').hidden = !top;
    card.querySelector('.new').hidden = !isNew;
    const save = card.querySelector('.save');
    const pinned = saved.has(card.dataset.id);
    save.setAttribute('aria-pressed', String(pinned));
    save.title = pinned ? 'Parel uit Bewaard halen' : 'Parel bewaren';
    save.setAttribute('aria-label', save.title);
    const vote = card.querySelector('.vote-btn');
    vote.disabled = voting;
    vote.classList.toggle('voted', voted);
    vote.setAttribute('aria-pressed', String(voted));
    vote.title = voted ? 'Stem intrekken' : 'Stem op deze parel';
    vote.setAttribute('aria-label', vote.title + ', ' + (data.votes || 0) + ' stemmen');
    vote.textContent = data.votes > 0 ? '⭐ ' + data.votes : '⭐';
}

// ── Comments ───────────────────────────────────────────────────────────
const MAX_VISIBLE    = 3;
const CACHE_TTL_MS   = 5 * 60 * 1000;   // 5 minuten
const commentCache   = Object.create(null);               // id → { docs, ts }

// Toggling opent/sluit alleen het FORMULIER; de lijst is altijd zichtbaar
function toggleComments(id) {
    const form = document.getElementById(`comment-form-${id}`);
    const btn  = document.getElementById(`ctoggle-${id}`);
    if (!form) return;

    const isOpen = form.style.display !== 'none';
    form.style.display = isOpen ? 'none' : 'block';
    btn.classList.toggle('open', !isOpen);
    btn.setAttribute('aria-expanded', String(!isOpen));

    if (!isOpen) {
        let saved = '';
        try { saved = localStorage.getItem('comment_name') || ''; } catch {}
        const nameEl = document.getElementById(`cname-${id}`);
        if (!form.resetPrivacy) {
            if (!nameEl.value) nameEl.value = saved;
            const remember = form.querySelector('.remember-name input');
            remember.checked = !!saved;
            remember.onchange = () => {
                if (!remember.checked) try { localStorage.removeItem('comment_name'); } catch {}
            };
            form.resetPrivacy = PublicText.bind(form.querySelector('.comment-privacy'), nameEl,
                form.querySelector('.comment-text-input'));
        }
        setTimeout(() => { const t = document.getElementById(`ctext-${id}`); if (t) t.focus(); }, 50);
    }
}

async function loadComments(id) {
    const listEl = document.getElementById(`comment-list-${id}`);
    if (!listEl) return;

    // Gebruik cache als die nog vers is (voorkomt herlaad bij stem/filter)
    const cached = commentCache[id];
    if (cached && (Date.now() - cached.ts) < CACHE_TTL_MS) {
        renderComments(id, cached.docs, false);
        updateCommentBtn(id, cached.docs.length);
        return;
    }

    try {
        const snap = await db.collection(COLLECTION).doc(id)
            .collection('comments').orderBy('timestamp', 'asc').get();
        commentCache[id] = { docs: snap.docs, ts: Date.now() };
        renderComments(id, snap.docs, false);
        updateCommentBtn(id, snap.size);
    } catch (e) {
        if (listEl) listEl.innerHTML = '<div class="comment-empty">Reacties konden niet worden geladen.</div>';
    }
}

function updateCommentBtn(id, count) {
    const btn = document.getElementById(`ctoggle-${id}`);
    if (btn) btn.textContent = count > 0 ? `💬 ${count}` : '💬';
}

function renderComments(id, docs, showAll) {
    const listEl = document.getElementById(`comment-list-${id}`);
    if (!listEl) return;
    listEl._allDocs = docs;

    if (docs.length === 0) {
        listEl.innerHTML = '<div class="comment-empty">Nog geen reacties. Wees de eerste!</div>';
        return;
    }

    const visible   = showAll ? docs : docs.slice(0, MAX_VISIBLE);
    const remaining = docs.length - visible.length;

    const itemsHtml = visible.map(doc => {
        const c  = doc.data();
        const ts = c.timestamp
            ? c.timestamp.toDate().toLocaleDateString('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'short' })
            : '';
        return `<div class="comment-item">
            <div class="comment-header">
                <span class="comment-name">${escapeHtml(c.name)}</span>
                <span class="comment-time">${ts}</span>
            </div>
            <div class="comment-body">${escapeHtml(c.text)}</div>
        </div>`;
    }).join('');

    listEl.innerHTML = itemsHtml;
    if (remaining > 0 || showAll && docs.length > MAX_VISIBLE) {
        const more = document.createElement('button');
        more.className = 'comment-more-btn';
        more.textContent = showAll ? 'Reacties inklappen' : 'Meer reacties tonen (' + remaining + ' meer)';
        more.onclick = () => renderComments(id, docs, !showAll);
        listEl.append(more);
    }
}

async function submitComment(id) {
    const nameEl = document.getElementById(`cname-${id}`);
    const textEl = document.getElementById(`ctext-${id}`);
    const msgEl  = document.getElementById(`cmsg-${id}`);
    const submitBtn = document.getElementById('comments-' + id).querySelector('.comment-submit-btn');
    if (submitBtn.disabled) return;

    const name = nameEl.value.trim();
    const text = textEl.value.trim();

    if (!name) { if (msgEl) msgEl.textContent = 'Vul je naam in.'; nameEl.focus(); return; }
    if (!text) { if (msgEl) msgEl.textContent = 'Schrijf een reactie.'; textEl.focus(); return; }
    if (msgEl) msgEl.textContent = '';

    const form = submitBtn.closest('.comment-form');
    const remember = form.querySelector('.remember-name input');
    nameEl.disabled = textEl.disabled = remember.disabled = submitBtn.disabled = true;
    try {
        await db.collection(COLLECTION).doc(id).collection('comments').add({
            name,
            text,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        if (remember.checked) {
            try { localStorage.setItem('comment_name', name); }
            catch { showToast('Reactie geplaatst. Je browser kon de naam niet onthouden.'); }
        } else nameEl.value = '';
        textEl.value = '';
        form.resetPrivacy?.();
        // Cache wissen zodat de nieuwe reactie meteen verschijnt
        delete commentCache[id];
        await loadComments(id);
    } catch (e) {
        if (msgEl) msgEl.textContent = 'Plaatsen mislukt, probeer opnieuw.';
    } finally {
        nameEl.disabled = textEl.disabled = remember.disabled = submitBtn.disabled = false;
    }
}

// ── Stemmen ────────────────────────────────────────────────────────────
let temporaryVote = null, voting = false, voteStorage = true;
function getMyVote() {
    if (!voteStorage) return temporaryVote;
    try { return localStorage.getItem('klantparels_vote') || null; }
    catch { return temporaryVote; }
}

function saveMyVote(id) {
    temporaryVote = id;
    try {
        if (id) localStorage.setItem('klantparels_vote', id);
        else localStorage.removeItem('klantparels_vote');
    } catch { voteStorage = false; showToast('Stem verwerkt. Je browser kan je keuze niet bewaren.'); }
}

async function voteQuote(id) {
    if (voting) return;
    voting = true;
    const previous = getMyVote();
    const next = previous === id ? null : id;
    for (const card of cards.values()) {
        card.stamp = null;
        card.querySelector('.vote-btn').disabled = true;
    }
    try {
        // Verplaats één ster in één transactie. Een verwijderde vorige parel
        // mag een nieuwe stem niet blokkeren. Na een reset nooit onder nul.
        await db.runTransaction(async transaction => {
            const collection = db.collection(COLLECTION);
            const oldRef = previous && !previous.includes('/') && collection.doc(previous);
            const newRef = next && collection.doc(next);
            const oldDoc = oldRef && await transaction.get(oldRef);
            const newDoc = newRef && await transaction.get(newRef);
            if (newRef && (!newDoc.exists || newDoc.data().active === false)) throw Error('Niet beschikbaar');
            if (oldDoc?.exists && oldDoc.data().votes > 0)
                transaction.update(oldRef, { votes: oldDoc.data().votes - 1 });
            if (newRef) transaction.update(newRef, { votes: Math.max(0, newDoc.data().votes || 0) + 1 });
        });
        saveMyVote(next);
    } catch { showToast('Stemmen mislukt. Je vorige keuze blijft staan.'); }
    finally { voting = false; applyFilters(); }
}

const wall = document.getElementById('wall');
const search = document.getElementById('search');
const savedButton = document.getElementById('saved-toggle');
const more = document.getElementById('older');
const toggle = document.getElementById('filter-toggle');
const filters = document.getElementById('filter-bar');
const saved = DnsSite.bookmarks('dnssec.pearls', applyFilters);
const cards = new Map();
const savedQueries = new Map();
const validId = id => id && !id.includes('/') && id.length <= 160 && id !== '.' && id !== '..';
const publicRows = rows => rows.map(row => ({ id: row.id, data: row.data() })).filter(row => row.data.active !== false);
let savedOnly = false, focusId = '', loaded = false, limit = 200, hasMore = false;

// Reacties pas ophalen als de parel bijna in beeld is. Filteren, stemmen en
// nieuwe snapshots laten de bestaande knoppen, media en reactietekst intact.
const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        loadComments(target.dataset.id);
    }
}, { rootMargin: '350px' }) : null;

function clearHash() {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}

function setFilter(key, value) {
    filterState[key] = value;
    applyFilters();
}

function resetFilters() {
    search.value = '';
    filterState = { sort: 'newest', type: 'all', period: 'all', category: 'all' };
    savedOnly = false;
    focusId = '';
}

// Een oude bladwijzer kan buiten de laatste 200 parels vallen. Vraag alleen
// ontbrekende documenten op, in groepen, zolang Bewaard open is. Het gewone
// overzicht houdt zijn liveverbinding en eventuele onvoltooide reacties.
function olderBookmarks(ids) {
    const groups = new Map();
    if (savedOnly && hasMore) {
        const known = new Set(allDocs.map(row => row.id));
        const other = ids.filter(id => !known.has(id)).sort();
        for (let i = 0; i < other.length; i += 30) {
            const group = other.slice(i, i + 30);
            groups.set(JSON.stringify(group), group);
        }
    }
    for (const [key, listener] of savedQueries) {
        if (groups.has(key)) continue;
        listener.stop();
        savedQueries.delete(key);
    }
    for (const [key, group] of groups) {
        if (savedQueries.has(key)) continue;
        const listener = { rows: [], pending: true };
        savedQueries.set(key, listener);
        const query = db.collection(COLLECTION).where(firebase.firestore.FieldPath.documentId(), 'in', group);
        listener.stop = query.onSnapshot(snapshot => {
            listener.rows = publicRows(snapshot.docs);
            listener.pending = false;
            queueMicrotask(applyFilters);
        }, () => {
            listener.pending = false;
            listener.failed = true;
            queueMicrotask(applyFilters);
        });
    }
    const queries = [...savedQueries.values()];
    document.getElementById('retry-saved').hidden = !queries.some(q => q.failed);
    return { rows: queries.flatMap(q => q.rows), loading: queries.some(q => q.pending) };
}

function applyFilters() {
    const now = Date.now();
    const matches = DnsSite.match(search.value);
    const { sort, type, period, category } = filterState;
    const days = { week: 7, month: 30 }[period];
    const changed = Number(sort !== 'newest') + Number(type !== 'all') + Number(period !== 'all') + Number(category !== 'all');
    for (const button of filters.querySelectorAll('.chip')) {
        const [, key, value] = button.id.split('-');
        button.classList.toggle('active', filterState[key] === value);
        button.setAttribute('aria-pressed', String(filterState[key] === value));
    }
    toggle.querySelector('span').textContent = changed || '';
    toggle.setAttribute('aria-pressed', String(changed > 0));
    savedButton.setAttribute('aria-pressed', String(savedOnly));
    const ids = saved.ids().filter(validId);
    savedButton.querySelector('span').textContent = ids.length || '';
    document.getElementById('clear').hidden = !changed && !savedOnly && !search.value && !focusId;
    if (!loaded) return;
    const older = olderBookmarks(ids);
    const rows = allDocs.concat(older.rows);
    const source = savedOnly ? rows.filter(row => saved.has(row.id)) : rows;
    const filtered = source.filter(({ id, data }) => {
        if (focusId && id !== focusId) return false;
        if (!matches(data.quote, data.customerName, data.category)) return false;
        if (days && (data.timestamp?.toMillis() || 0) < now - days * 86400000) return false;
        const kind = !data.imageUrl ? 'text' : ['video','audio'].includes(data.mediaType) ? data.mediaType : 'photo';
        return (type === 'all' || type === kind) && (category === 'all' || category === data.category);
    });
    filtered.sort((a, b) => {
        const recent = (b.data.timestamp?.toMillis() || 0) - (a.data.timestamp?.toMillis() || 0);
        if (sort === 'newest') return recent;
        if (sort === 'oldest') return -recent;
        return (b.data.votes || 0) - (a.data.votes || 0) || recent;
    });

    const best = rows.reduce((winner, row) => (row.data.votes || 0) > (winner?.data.votes || 0) ? row : winner, null);
    const count = document.getElementById('filter-count');
    const suffix = hasMore && !savedOnly ? ' geladen parels' : source.length === 1 ? ' parel' : ' parels';
    count.textContent = focusId ? 'Gedeelde parel' : older.loading ? 'Bladwijzers ophalen…' :
        filtered.length + ' van ' + source.length + suffix;
    document.querySelector('.search-row').hidden = !!focusId;
    if (focusId) filters.hidden = true;
    toggle.setAttribute('aria-expanded', String(!filters.hidden));
    more.hidden = !hasMore || !!focusId || savedOnly;
    const mine = getMyVote();
    const active = new Set(rows.map(row => row.id));
    const visible = new Set(filtered.map(row => row.id));
    for (const [id, card] of cards) {
        if (!visible.has(id)) {
            observer?.unobserve(card);
            card.querySelectorAll('audio,video').forEach(media => media.pause());
            card.remove();
            if (!active.has(id)) {
                cards.delete(id);
                delete commentCache[id];
                delete translationCache[id];
            }
        }
    }
    wall.querySelectorAll('.empty-state,.loading-state').forEach(node => node.remove());
    if (!filtered.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = focusId ? 'Deze parel is niet (meer) beschikbaar.' :
            older.loading ? 'Bewaarde parels laden…' :
            savedOnly && ids.length && !source.length ? 'Deze opgeslagen parels zijn nu niet beschikbaar.' :
            savedOnly && !ids.length ? 'Gebruik het bladwijzertje bij een parel om hem hier terug te vinden.' :
            !allDocs.length ? 'Nog geen parels om te tonen.' : 'Geen treffers. Probeer een ander zoekwoord of wis de filters.';
        wall.append(empty);
        return;
    }
    let position = wall.firstElementChild;
    for (const { id, data } of filtered) {
        const version = JSON.stringify([data.quote, data.category, data.customerName, data.imageUrl, data.mediaType, data.blurFaces, data.timestamp?.toMillis()]);
        let card = cards.get(id);
        if (card?.version !== version) {
            delete translationCache[id];
            const fresh = buildCard(id, data);
            fresh.version = version;
            if (card) {
                observer?.unobserve(card);
                // Ook bij een redactionele aanpassing blijft de reactie bewerkbaar.
                fresh.querySelector('.comment-section').replaceWith(card.querySelector('.comment-section'));
                fresh.querySelector('.comment-toggle-btn').replaceWith(card.querySelector('.comment-toggle-btn'));
                if (position === card) position = card.nextElementSibling;
                card.querySelectorAll('audio,video').forEach(media => media.pause());
                card.remove();
            }
            cards.set(id, fresh);
            card = fresh;
        }
        updateCard(card, data, !focusId && !savedOnly && id === best?.id, id === mine);
        const entering = !card.isConnected;
        if (card !== position) wall.insertBefore(card, position);
        position = card.nextElementSibling;
        if (entering) {
            if (observer) observer.observe(card);
            else loadComments(id);
        }
    }
}

document.getElementById('retry-saved').onclick = () => {
    for (const [key, listener] of savedQueries) {
        if (listener.failed) {
            listener.stop();
            savedQueries.delete(key);
        }
    }
    applyFilters();
};
toggle.onclick = () => {
    filters.hidden = !filters.hidden;
    toggle.setAttribute('aria-expanded', String(!filters.hidden));
};
savedButton.onclick = () => {
    savedOnly = !savedOnly;
    clearHash();
    applyFilters();
};
search.oninput = applyFilters;
document.getElementById('clear').onclick = () => {
    const single = !!focusId;
    clearHash();
    resetFilters();
    if (single) startWall();
    else applyFilters();
    search.focus();
};
more.onclick = () => {
    limit += 200;
    startWall();
};
document.addEventListener('keydown', event => {
    if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !focusId &&
        !document.querySelector('dialog[open]') && !event.target.matches('input,textarea,select')) {
        event.preventDefault();
        search.focus();
    }
});
window.addEventListener('storage', event => {
    if (event.key === 'klantparels_vote' || event.key === null) applyFilters();
});

function unavailable() {
    const error = document.createElement('div');
    error.className = 'empty-state';
    error.textContent = 'Ophalen is niet gelukt. ';
    const retry = document.createElement('button');
    retry.className = 'site-btn';
    retry.textContent = 'Opnieuw laden';
    retry.onclick = () => db ? startWall() : location.reload();
    error.append(retry);
    for (const { stop } of savedQueries.values()) stop();
    savedQueries.clear();
    document.getElementById('retry-saved').hidden = true;
    wall.replaceChildren(error);
    loaded = false;
    more.hidden = true;
    wall.removeAttribute('aria-busy');
}

function startWall() {
    if (!db) return unavailable();
    unsubscribe?.();
    const records = db.collection(COLLECTION);
    const query = focusId ? records.doc(focusId) : records.orderBy('timestamp', 'desc').limit(limit);
    more.disabled = true;
    wall.setAttribute('aria-busy','true');
    unsubscribe = query.onSnapshot(snapshot => {
        const rows = focusId ? (snapshot.exists ? [snapshot] : []) : snapshot.docs;
        allDocs = publicRows(rows);
        hasMore = !focusId && rows.length === limit;
        loaded = true;
        more.disabled = false;
        wall.removeAttribute('aria-busy');
        applyFilters();
    }, unavailable);
}

function openRoute() {
    const hash = location.hash;
    for (const modal of document.querySelectorAll('dialog[open]')) {
        if (modal.id !== 'add-modal' || hash !== '#toevoegen') modal.close();
    }
    resetFilters();
    if (hash === '#bewaard') savedOnly = true;
    else if (hash === '#toevoegen' && !document.getElementById('add-modal').open) openAddModal();
    else if (hash.startsWith('#parel=')) {
        let id;
        try { id = decodeURIComponent(hash.slice(7)); } catch {}
        if (validId(id)) focusId = id;
        else showToast('Deze link is ongeldig.');
    }
    startWall();
}

document.getElementById('submit-open').disabled = !db;
window.addEventListener('hashchange', openRoute);
openRoute();
