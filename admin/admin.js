// ── Firebase: Quotes (Realtime Database) ──────────────────────────────
const QUOTES_CONFIG = {
    apiKey:            "AIzaSyDeH8CLVTQBedgLrKNU3cvrpjs7J2eAL4o",
    authDomain:        "dnssec-quotes.firebaseapp.com",
    databaseURL:       "https://dnssec-quotes-default-rtdb.europe-west1.firebasedatabase.app",
    projectId:         "dnssec-quotes",
    storageBucket:     "dnssec-quotes.firebasestorage.app",
    messagingSenderId: "40756484574",
    appId:             "1:40756484574:web:95655704564cfac23d654f",
};

// ── Firebase: Klantparels (Firestore) ─────────────────────────────────
const KLANTPARELS_CONFIG = {
    apiKey:            "AIzaSyBm136XADZqyBL6wgUMjlNKyTL255DSSFw",
    authDomain:        "dnssec-cs.firebaseapp.com",
    projectId:         "dnssec-cs",
    storageBucket:     "dnssec-cs.firebasestorage.app",
    messagingSenderId: "124601509536",
    appId:             "1:124601509536:web:93a2023a9077cfe235cbc5",
};

let rtdb, fsdb;
function startDatabase() {
    if (rtdb && fsdb) return;
    if (!window.firebase?.database || !window.firebase?.firestore) {
        throw new Error('Kan de verbinding met Firebase niet starten. Laad de pagina opnieuw.');
    }
    rtdb ??= firebase.initializeApp(QUOTES_CONFIG, 'quotes').database();
    fsdb ??= firebase.initializeApp(KLANTPARELS_CONFIG, 'klantparels').firestore();
}

const GITHUB_REPO    = 'iMerijn/iMerijn.github.io';
const QUOTES_PATH    = 'quotes/quotes.md';
const NUMMERS_PATH   = 'muziek/nummers.json';
const ARTIESTEN_PATH = 'muziek/artiesten.json';
const KP_COLLECTION  = 'klantenservice-quotes';

let githubToken  = '';
let currentApp   = 'quotes';

// ── Auth ──────────────────────────────────────────────────────────────
function resetLoginBtn() {
    const btn = document.getElementById('login-btn');
    btn.disabled = false;
    btn.textContent = 'Inloggen';
}

async function login() {
    const token = document.getElementById('pat-input').value.trim();
    if (!token || document.getElementById('login-btn').disabled) return;
    document.getElementById('pat-input').value = '';

    const btn = document.getElementById('login-btn');
    btn.disabled = true;
    btn.textContent = 'Controleren...';
    document.getElementById('login-error').style.display = 'none';

    try {
        startDatabase();
        // Een openbaar bestand lezen bewijst geen schrijfrechten.
        const resp = await fetch(
            `https://api.github.com/repos/${GITHUB_REPO}`,
            {
                headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
                cache: 'no-store',
                signal: AbortSignal.timeout(15000),   // niet eindeloos op "Controleren..." blijven staan
            }
        );
        if (resp.status === 401) throw new Error('GitHub herkent dit token niet. Is het volledig gekopieerd en niet verlopen of ingetrokken?');
        if (!resp.ok) throw new Error(`Token werkt niet (GitHub-fout ${resp.status}). Controleer of je de juiste scope hebt.`);
        const repo = await resp.json();
        if (repo.permissions?.push !== true) throw new Error('Dit account heeft geen schrijfrechten op deze repository.');
        githubToken = token;
        showAdmin();
    } catch (e) {
        githubToken = '';
        document.getElementById('login-section').style.display = 'block';
        document.getElementById('admin-section').style.display = 'none';
        const geenVerbinding = e.name === 'TimeoutError' || e.name === 'TypeError';
        const errorEl = document.getElementById('login-error');
        errorEl.textContent = geenVerbinding ? 'Geen verbinding met GitHub. Probeer het opnieuw.' : e.message;
        errorEl.style.display = 'block';
        resetLoginBtn();
    }
}

function endSession() {
    githubToken = '';
    clearTimeout(quotesRenderTimer);
    clearTimeout(songTimer);
    rtdb?.ref('pending_quotes').off();
    rtdb?.ref('pending_songs').off();
    kpUnsubscribe?.();
    kpUnsubscribe = null;
    document.getElementById('pat-input').value = '';
    document.getElementById('admin-section').style.display = 'none';
}

function logout() {
    endSession();
    location.reload();
}

window.addEventListener('pagehide', endSession);
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

function showAdmin() {
    document.getElementById('login-section').style.display = 'none';
    document.getElementById('admin-section').style.display = 'block';
    switchApp('quotes');
}

const panels = {
    quotes: { hint: 'Zoek een quote', load: loadQuotes },
    klantparels: { hint: 'Zoek op tekst, product of categorie', load: loadKlantparels },
    muziek: { hint: 'Zoek op titel, artiest of genre', load: loadMuziek }
};
const search = document.getElementById('admin-search');
const filter = document.getElementById('kp-filter');
const reset = document.getElementById('reset-filter');
function switchApp(app) {
    if (!githubToken || !Object.hasOwn(panels, app)) return;
    panels[currentApp].query = search.value;
    if (currentApp !== app) document.querySelectorAll('audio,video').forEach(player => player.pause());
    currentApp = app;
    for (const name of Object.keys(panels)) {
        const tab = document.getElementById('apptab-' + name);
        tab.classList.toggle('active', app === name);
        tab.setAttribute('aria-pressed', app === name);
        document.getElementById('panel-' + name).style.display = app === name ? 'block' : 'none';
    }
    const panel = panels[app];
    search.placeholder = panel.hint;
    search.value = panel.query || '';
    filter.hidden = app !== 'klantparels';
    if (!panel.loaded) {
        panel.loaded = true;
        panel.load();
    }
    filterCards();
}

function filterCards() {
    const matches = DnsSite.match(search.value);
    const mode = filter.hidden ? 'all' : filter.value;
    const cards = document.getElementById(currentApp + '-list').querySelectorAll('.item-card');
    let shown = 0;
    for (const card of cards) {
        const visible = matches(card.querySelector('.quote-text')?.textContent, card.querySelector('.item-meta')?.textContent)
            && (mode === 'all' || card.dataset.tags?.split(' ').includes(mode));
        if (!visible) card.querySelectorAll('audio,video').forEach(player => player.pause());
        card.hidden = !visible;
        if (visible) shown++;
    }
    reset.hidden = !search.value && mode === 'all';
    document.getElementById('admin-count').textContent = reset.hidden || !cards.length ? ''
        : shown ? `${shown} van ${cards.length} zichtbaar` : 'Geen resultaten. Pas je zoekopdracht aan of wis de filters.';
}

// Realtime updates mogen de huidige zoekopdracht niet ongedaan maken.
for (const name of Object.keys(panels)) {
    new MutationObserver(() => { if (currentApp === name) filterCards(); })
        .observe(document.getElementById(name + '-list'), { childList: true });
}
search.oninput = filterCards;
filter.onchange = filterCards;
reset.onclick = () => {
    search.value = '';
    if (!filter.hidden) filter.value = 'all';
    filterCards();
    search.focus();
};
document.addEventListener('keydown', event => {
    if (!githubToken || event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey
        || event.target.matches('input,textarea,select') || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    search.focus();
});

// ════════════════════════════════════════════════════════════════════
// QUOTES
// ════════════════════════════════════════════════════════════════════
let allQuotes         = [];
let quotesView        = 'pending';
const quotesBusy = new Set();
let quotesFirstLoad   = true;
let quotesRenderTimer = null;

function loadQuotes() {
    rtdb.ref('pending_quotes').on('value', snap => {
        allQuotes = [];
        snap.forEach(child => {
            const val = child.val();
            if (val && typeof val === 'object') allQuotes.push({ ...val, id: child.key });
        });
        if (quotesFirstLoad) {
            quotesFirstLoad = false;
            renderQuotesView();
        } else {
            clearTimeout(quotesRenderTimer);
            quotesRenderTimer = setTimeout(renderQuotesView, 800);
        }
    }, err => {
        document.getElementById('quotes-debug').textContent = `⚠️ Firebase fout: ${err.message}`;
        document.getElementById('quotes-list').innerHTML = `<div class="empty-state" style="color:var(--red)">Kan data niet laden.</div>`;
    });
}

function forceRefreshQuotes() {
    rtdb.ref('pending_quotes').off();
    quotesFirstLoad = true;
    allQuotes = [];
    document.getElementById('quotes-list').innerHTML = '<div class="empty-state">Herladen...</div>';
    document.getElementById('quotes-debug').textContent = '';
    loadQuotes();
}

function switchQuotesView(view) {
    quotesView = view;
    document.getElementById('subtab-pending').classList.toggle('active',  view === 'pending');
    document.getElementById('subtab-rejected').classList.toggle('active', view === 'rejected');
    renderQuotesView();
}

const isPending  = q => !q.status || q.status === 'pending';
const isRejected = q => q.status === 'rejected';

function renderQuotesView() {
    const pendingList  = allQuotes.filter(isPending);
    const rejectedList = allQuotes.filter(isRejected);

    document.getElementById('count-pending').textContent  = pendingList.length;
    document.getElementById('count-rejected').textContent = rejectedList.length;
    document.getElementById('quotes-debug').textContent =
        `${allQuotes.length} inzendingen · ${pendingList.length} ingediend · ${rejectedList.length} afgekeurd`;

    const filtered = (quotesView === 'pending' ? pendingList : rejectedList)
        .sort((a, b) => quotesView === 'pending'
            ? a.submitted_at - b.submitted_at
            : b.submitted_at - a.submitted_at);

    const listEl = document.getElementById('quotes-list');
    if (filtered.length === 0) {
        listEl.innerHTML = quotesView === 'pending'
            ? '<div class="empty-state">Geen quotes wachtend 🎉</div>'
            : '<div class="empty-state">Geen afgekeurde quotes</div>';
        return;
    }

    listEl.innerHTML = filtered.map(q => {
        const id = escHtml(q.id);
        const label = quotesView === 'pending' ? '✓ Goedkeuren' : '↩ Alsnog goedkeuren';
        const privacy = PublicText.check(q.text).labels.length > 0;
        return `<div class="item-card" id="qcard-${id}" data-key="${id}">
            <p class="quote-text">"${escHtml(q.text)}"</p>
            <div class="item-meta">${new Date(q.submitted_at).toLocaleString('nl-NL')}</div>
            ${privacy ? '<p class="review-warning">Controleer de contactgegevens vóór publicatie.</p>' : ''}
            <div class="item-actions">
                <button class="btn-approve" id="approve-${id}">${label}</button>
                <button class="btn-edit" id="revise-${id}">Bewerken</button>
                ${quotesView === 'pending' ? `<button class="btn-reject" id="reject-${id}">✗ Afwijzen</button>` : ''}
            </div>
            <div class="card-status" role="status" id="qstatus-${id}"></div>
        </div>`;
    }).join('');
    for (const id of quotesBusy) setQuotesBusy(id, true);
}

document.getElementById('quotes-list').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = button.closest('.item-card').dataset.key;
    if (button.classList.contains('btn-edit')) editSubmission(id);
    if (button.classList.contains('btn-approve')) approveQuote(id);
    if (button.classList.contains('btn-reject')) rejectQuote(id);
});

function setQuotesBusy(id, busy) {
    if (busy) quotesBusy.add(id);
    else quotesBusy.delete(id);
    ['approve','reject','revise'].forEach(t => {
        const el = document.getElementById(`${t}-${id}`);
        if (el) el.disabled = busy;
    });
}

function approveQuote(id) { return moderateQuote(id, true); }
function rejectQuote(id) { return moderateQuote(id, false); }

async function moderateQuote(id, approve) {
    const quote = allQuotes.find(q => q.id === id);
    if (!quote || quotesBusy.has(id)) return;
    const status = () => document.getElementById(`qstatus-${id}`);
    setQuotesBusy(id, true);
    status().className = 'card-status';
    status().textContent = 'Bezig…';
    try {
        if (approve) {
            const text = String(quote.text || '').trim();
            await addToQuotesMd(text);
            // De melding en de status horen bij dezelfde goedkeuring.
            const key = rtdb.ref('approved_quotes').push().key;
            await rtdb.ref().update({
                [`pending_quotes/${id}/status`]: 'approved',
                [`approved_quotes/${key}`]: { text, approved_at: Date.now() }
            });
        } else {
            await rtdb.ref(`pending_quotes/${id}`).update({ status: 'rejected' });
        }
        quote.status = approve ? 'approved' : 'rejected';
        document.getElementById(`qcard-${id}`)?.classList.add('done');
        if (status()) {
            status().textContent = approve ? '✓ Goedgekeurd' : 'Afgewezen';
            status().className = 'card-status ok';
        }
        quotesBusy.delete(id);
    } catch (e) {
        if (status()) {
            status().textContent = 'Fout bij verwerken. ' + e.message;
            status().className = 'card-status err';
        }
        setQuotesBusy(id, false);
    }
}

// Bewerken laat een inzending in dezelfde wachtrij staan. De tekst komt
// uitsluitend via de afzonderlijke goedkeuring in het openbare quotebestand.
const reviewDialog = document.getElementById('review-modal');
const reviewInput = document.getElementById('review-input');
const reviewSave = document.getElementById('review-save');
const reviewMessage = document.getElementById('review-message');
const reviewCheck = PublicText.bind(document.getElementById('review-privacy'), reviewInput);
let reviewOriginal = null;

function editSubmission(id) {
    const current = allQuotes.find(q => q.id === id);
    if (!current || quotesBusy.has(id)) return;
    reviewOriginal = { id, text: current.text, status: current.status };
    reviewInput.value = current.text || '';
    reviewInput.disabled = reviewSave.disabled = false;
    reviewMessage.textContent = '';
    reviewCheck();
    reviewDialog.showModal();
}

reviewDialog.addEventListener('close', () => {
    if (reviewDialog.open) return;
    reviewInput.value = '';
    reviewCheck();
    reviewOriginal = null;
});
reviewDialog.querySelector('.btn-cancel').onclick = () => reviewDialog.close();
reviewDialog.addEventListener('click', event => { if (event.target === reviewDialog) reviewDialog.close(); });
reviewDialog.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const original = reviewOriginal;
    if (!original || reviewSave.disabled) return;
    const { id } = original;
    const text = reviewInput.value.trim();
    if (!validQuote(text)) {
        reviewMessage.textContent = 'Vul één quote in zonder losse scheidingsregels (---).';
        reviewInput.focus();
        return;
    }
    if (text === original.text) return reviewDialog.close();
    setQuotesBusy(id, true);
    reviewInput.disabled = reviewSave.disabled = true;
    reviewMessage.textContent = 'Wijziging opslaan…';
    try {
        const { committed } = await rtdb.ref('pending_quotes/' + id).transaction(current => {
            if (!current || current.text !== original.text || current.status !== original.status) return;
            return { ...current, text };
        }, undefined, false);
        if (!committed) {
            if (original === reviewOriginal) reviewMessage.textContent =
                'Iemand heeft deze inzending intussen gewijzigd of beoordeeld. Kopieer zo nodig je tekst en open de inzending opnieuw.';
            return;
        }
        const item = allQuotes.find(q => q.id === id);
        if (item && item.text === original.text) item.text = text;
        clearTimeout(quotesRenderTimer);
        quotesBusy.delete(id);
        renderQuotesView();
        if (original === reviewOriginal) {
            reviewDialog.close();
            const status = document.getElementById('qstatus-' + id);
            if (status) {
                status.textContent = 'Opgeslagen. De beoordeling is ongewijzigd.';
                status.className = 'card-status ok';
            }
            document.getElementById('revise-' + id)?.focus();
        }
    } catch {
        if (original === reviewOriginal) reviewMessage.textContent = 'Opslaan is niet gelukt. Controleer je verbinding en probeer het opnieuw.';
    } finally {
        setQuotesBusy(id, false);
        if (original === reviewOriginal) reviewInput.disabled = reviewSave.disabled = false;
    }
};

function validQuote(text) {
    return !!text && text.length <= 1000 && !/^\s*---\s*$/m.test(text);
}

async function addToQuotesMd(quoteText) {
    if (!validQuote(quoteText)) {
        throw new Error('Vul één quote in zonder losse scheidingsregels (---).');
    }
    // GitHub kan al klaar zijn terwijl het bijwerken van Firebase mislukte.
    // Lees bij een conflict opnieuw, zodat gelijktijdige inzendingen behouden blijven.
    const normalize = text => text.trim().replace(/\s+/g, ' ');
    for (let attempt = 0; attempt < 3; attempt++) {
        const file = await bestandApi(QUOTES_PATH);
        const current = decodeFile(file.content);
        if (current.split(/^\s*---\s*$/m).some(q => normalize(q) === normalize(quoteText))) return;
        try {
            await bestandApi(QUOTES_PATH, {
                method: 'PUT',
                body: JSON.stringify({
                    message: 'Voeg een goedgekeurde quote toe',
                    content: encodeFile(current.trimEnd() + '\n\n---\n\n' + quoteText + '\n'),
                    sha: file.sha
                })
            });
            return;
        } catch (error) {
            if (error.status !== 409 || attempt === 2) throw error;
        }
    }
}

async function resetQuotesVotes() {
    if (!confirm('Alle stemmen op Quotes definitief verwijderen?')) return;
    const ts = Date.now();
    try {
        await rtdb.ref().update({ votes: null, 'metadata/votes_reset_at': ts });
    } catch (error) {
        alert('Reset mislukt. ' + error.message);
        return;
    }
    try {
        localStorage.removeItem('my_votes');
        localStorage.setItem('votes_reset_at', ts);
    } catch {}
    alert('✓ Stemmen van Quotes gereset.');
}

document.getElementById('edit-modal').addEventListener('cancel', closeEditModal);
document.getElementById('song-modal').addEventListener('cancel', closeSongModal);

// ════════════════════════════════════════════════════════════════════
// KLANTPARELS
// ════════════════════════════════════════════════════════════════════
let kpUnsubscribe = null;
let kpDocsMap = Object.create(null);

function loadKlantparels() {
    if (kpUnsubscribe) kpUnsubscribe();
    const listEl = document.getElementById('klantparels-list');
    listEl.innerHTML = '<div class="empty-state">Laden…</div>';
    kpUnsubscribe = fsdb.collection(KP_COLLECTION)
        .orderBy('timestamp', 'desc')
        .onSnapshot(snapshot => {
            const debugEl = document.getElementById('klantparels-debug');
            debugEl.textContent = `${snapshot.size} klantparel${snapshot.size === 1 ? '' : 's'} in de database`;
            const fragment = document.createDocumentFragment();
            kpDocsMap = Object.create(null);
            if (snapshot.empty) {
                listEl.innerHTML = '<div class="empty-state">Nog geen klantparels 💎</div>';
                return;
            }

            snapshot.forEach(doc => {
                const d = doc.data();
                kpDocsMap[doc.id] = d;
                const date  = d.timestamp?.toDate ? d.timestamp.toDate().toLocaleDateString('nl-NL', { timeZone: 'Europe/Amsterdam' }) : '—';
                const votes = Number(d.votes) || 0;

                const CATEGORY_LABELS = { sport:'Sport', trampolines:'Trampolines', zwembaden:'Zwembaden',
                    speeltoestellen:'Speeltoestellen', skelters:'Skelters', onderdelen:'Onderdelen', overig:'Overig' };

                const thumb = mediaPreview(d, false);
                const tags = [
                    d.customerName ? `🏷️ ${escHtml(d.customerName)}`          : null,
                    d.category     ? `📦 ${CATEGORY_LABELS[d.category] || escHtml(d.category)}` : null,
                    votes > 0      ? `⭐ ${votes} stem${votes !== 1 ? 'men' : ''}` : null,
                    `📅 ${date}`,
                ].filter(Boolean).map(t => `<span class="meta-tag">${t}</span>`).join('');

                const isActive = d.active !== false;   // ontbrekend veld = actief
                const card = document.createElement('div');
                card.className = `item-card${isActive ? '' : ' inactive'}`;
                card.id = `kpcard-${doc.id}`;
                const key = escHtml(doc.id);
                card.innerHTML = `
                    ${thumb}
                    <p class="quote-text">"${escHtml(d.quote)}"${isActive ? '' : '<span class="inactive-badge">Inactief</span>'}</p>
                    <div class="item-meta">${tags}</div>
                    <div class="item-actions">
                        <button class="btn-edit">✏️ Bewerken</button>
                        <button class="btn-active ${isActive ? '' : 'inactive'}" id="kp-active-${key}">
                            ${isActive ? '✓ Actief' : '⏸ Inactief'}
                        </button>
                        <button class="btn-blur ${d.blurFaces ? 'on' : ''}" id="kp-blur-${key}">
                            👁 Blur: ${d.blurFaces ? 'aan' : 'uit'}
                        </button>
                        <button class="btn-delete">🗑 Verwijderen</button>
                    </div>
                    <div class="card-status" role="status" id="kpstatus-${key}"></div>`;
                card.dataset.tags = mediaTags(d);
                card.querySelector('.btn-edit').onclick = () => openEditModal(doc.id);
                card.querySelector('.btn-active').onclick = () => toggleActive(doc.id, d.active !== false);
                card.querySelector('.btn-blur').hidden = !d.imageUrl || d.mediaType === 'audio';
                card.querySelector('.btn-blur').onclick = () => toggleBlurFaces(doc.id, !!d.blurFaces);
                card.querySelector('.btn-delete').onclick = () => deleteKlantparel(doc.id);
                const previous = document.getElementById('kp-comments-' + doc.id)?.closest('details');
                card.append(previous || commentsFor(doc.id));
                fragment.appendChild(card);
            });
            listEl.replaceChildren(fragment);
        }, err => {
            document.getElementById('klantparels-debug').textContent = `⚠️ Fout: ${err.message}`;
            document.getElementById('klantparels-list').innerHTML =
                `<div class="empty-state" style="color:var(--red)">Kan data niet laden.</div>`;
        });
}

function mediaTags(d) {
    const tags = [d.active !== false ? 'active' : 'hidden'];
    if (d.imageUrl) tags.push('media');
    if (d.imageUrl && d.mediaType !== 'audio' && d.blurFaces) tags.push('blur');
    else if (d.imageUrl && d.mediaType !== 'audio') tags.push('check');
    return tags.join(' ');
}

function mediaPreview(d, editing) {
    if (!d?.imageUrl || !songUrl(d.imageUrl)) return '';
    const src = escHtml(d.imageUrl);
    const attrs = editing ? 'style="max-height:100px;border-radius:12px;max-width:100%"' : 'class="item-thumb"';
    if (d.mediaType === 'audio') return `<audio controls preload="none" src="${src}"></audio>`;
    if (!editing && d.blurFaces) return '<span class="meta-tag">Vervaging actief · origineel bij bewerken</span>';
    return d.mediaType === 'video' ? `<video src="${src}" preload="none" controls ${attrs}></video>`
        : `<img src="${src}" loading="lazy" alt="" ${attrs}>`;
}

function commentsFor(id) {
    const details = document.createElement('details');
    details.className = 'kp-comments';
    const wrap = document.createElement('div');
    wrap.id = 'kp-comments-' + id;
    details.innerHTML = '<summary>Reacties bekijken</summary>';
    details.appendChild(wrap);
    details.ontoggle = () => {
        if (!details.open || wrap.dataset.loaded || !details.isConnected) return;
        wrap.dataset.loaded = 'true';
        wrap.textContent = 'Reacties laden…';
        loadKpComments(id);
    };
    return details;
}

async function loadKpComments(docId) {
    const wrap = document.getElementById(`kp-comments-${docId}`);
    if (!wrap) return;
    try {
        const snap = await fsdb.collection(KP_COLLECTION).doc(docId)
            .collection('comments').orderBy('timestamp', 'asc').get();

        if (snap.empty) {
            wrap.innerHTML = '<div class="kp-comments-title" style="color:var(--muted)">💬 Geen reacties</div>';
            return;
        }

        const rowsHtml = snap.docs.map(doc => {
            const c  = doc.data();
            const ts = c.timestamp?.toDate
                ? c.timestamp.toDate().toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' })
                : '—';
            return `<div class="kp-comment-row" data-key="${escHtml(doc.id)}">
                <div class="kp-comment-body">
                    <div class="kp-comment-meta">
                        <span class="kp-comment-name">${escHtml(c.name)}</span> · ${ts}
                    </div>
                    <div class="kp-comment-text">${escHtml(c.text)}</div>
                </div>
                <button class="btn-comment-delete" title="Reactie verwijderen"
                    aria-label="Reactie verwijderen">🗑</button>
            </div>`;
        }).join('');

        wrap.innerHTML = `<div class="kp-comments-title">💬 ${snap.size} reactie${snap.size !== 1 ? 's' : ''}</div>${rowsHtml}`;
        wrap.querySelectorAll('.kp-comment-row').forEach(row => {
            row.querySelector('button').onclick = () => deleteKpComment(docId, row.dataset.key, row);
        });
    } catch (e) {
        delete wrap.dataset.loaded;
        wrap.textContent = 'Reacties laden mislukt. Klap open om opnieuw te proberen.';
    }
}

async function deleteKpComment(docId, commentId, row) {
    if (!confirm('Deze reactie verwijderen?')) return;
    try {
        await fsdb.collection(KP_COLLECTION).doc(docId).collection('comments').doc(commentId).delete();
        if (row) { row.style.transition = 'opacity 0.25s'; row.style.opacity = '0'; setTimeout(() => { row.remove(); refreshKpCommentsTitle(docId); }, 250); }
    } catch (e) {
        alert('Verwijderen mislukt: ' + e.message);
    }
}

function refreshKpCommentsTitle(docId) {
    const wrap = document.getElementById(`kp-comments-${docId}`);
    if (!wrap) return;
    const remaining = wrap.querySelectorAll('.kp-comment-row').length;
    const titleEl   = wrap.querySelector('.kp-comments-title');
    if (titleEl) titleEl.textContent = remaining > 0
        ? `💬 ${remaining} reactie${remaining !== 1 ? 's' : ''}`
        : '💬 Geen reacties';
}

async function toggleActive(id, currentState) {
    const newState = !currentState;
    const btn  = document.getElementById(`kp-active-${id}`);
    const card = document.getElementById(`kpcard-${id}`);
    if (btn) btn.disabled = true;
    try {
        await fsdb.collection(KP_COLLECTION).doc(id).update({ active: newState });
        if (kpDocsMap[id]) {
            kpDocsMap[id].active = newState;
            const currentCard = document.getElementById(`kpcard-${id}`);
            if (currentCard) currentCard.dataset.tags = mediaTags(kpDocsMap[id]);
            filterCards();
        }
        if (btn) {
            btn.textContent = newState ? '✓ Actief' : '⏸ Inactief';
            btn.classList.toggle('inactive', !newState);
            btn.disabled = false;
            btn.onclick = () => toggleActive(id, newState);
        }
        if (card) {
            card.classList.toggle('inactive', !newState);
            const quoteEl = card.querySelector('.quote-text');
            if (quoteEl) {
                const badge = quoteEl.querySelector('.inactive-badge');
                if (newState && badge)  badge.remove();
                if (!newState && !badge) quoteEl.insertAdjacentHTML('beforeend', '<span class="inactive-badge">Inactief</span>');
            }
        }
    } catch (e) {
        alert('Bijwerken mislukt: ' + e.message);
        if (btn) btn.disabled = false;
    }
}

async function toggleBlurFaces(id, currentState) {
    const newState = !currentState;
    const btn = document.getElementById(`kp-blur-${id}`);
    if (btn) btn.disabled = true;
    try {
        await fsdb.collection(KP_COLLECTION).doc(id).update({ blurFaces: newState });
        if (kpDocsMap[id]) {
            kpDocsMap[id].blurFaces = newState;
            const currentCard = document.getElementById(`kpcard-${id}`);
            if (currentCard) currentCard.dataset.tags = mediaTags(kpDocsMap[id]);
            filterCards();
        }
        if (btn) {
            btn.textContent = `👁 Blur: ${newState ? 'aan' : 'uit'}`;
            btn.classList.toggle('on', newState);
            btn.disabled = false;
            btn.onclick = () => toggleBlurFaces(id, newState);
        }
    } catch (e) {
        alert('Bijwerken mislukt: ' + e.message);
        if (btn) btn.disabled = false;
    }
}

async function deleteKlantparel(id) {
    if (!confirm('Deze klantparel verwijderen?')) return;
    const btn    = document.getElementById(`kpcard-${id}`)?.querySelector('.btn-delete');
    const status = document.getElementById(`kpstatus-${id}`);
    if (btn) btn.disabled = true;
    try {
        await fsdb.collection(KP_COLLECTION).doc(id).delete();
        const card = document.getElementById(`kpcard-${id}`);
        if (card) { card.style.transition = 'opacity 0.3s'; card.style.opacity = '0'; setTimeout(() => card.remove(), 300); }
    } catch (e) {
        status.textContent = 'Verwijderen mislukt: ' + e.message;
        status.className = 'card-status err';
        if (btn) btn.disabled = false;
    }
}

// ── Edit modal ────────────────────────────────────────────────────────
let editDocId        = null;
let editMediaState   = 'keep';   // 'keep' | 'remove' | 'replace'
let editSelectedFile = null;
let editKind = null;
let editVersion = 0;

const resetEditPrivacy = PublicText.bind(document.getElementById('edit-privacy'),
    document.getElementById('edit-quote'), document.getElementById('edit-customer'));

function openEditModal(id) {
    const d = kpDocsMap[id];
    if (!d) return;
    editDocId      = id;
    editMediaState = 'keep';
    editSelectedFile = null;
    editVersion++;
    editKind = null;
    document.getElementById('edit-blur').checked = !!d.blurFaces;
    document.getElementById('edit-blur-wrap').hidden = !d.imageUrl || d.mediaType === 'audio';
    document.querySelectorAll('#edit-modal input, #edit-modal textarea, #edit-modal select, #edit-modal .btn-edit, #edit-modal .btn-delete').forEach(el => el.disabled = false);

    document.getElementById('edit-quote').value    = d.quote        || '';
    document.getElementById('edit-customer').value = d.customerName || '';
    document.getElementById('edit-category').value = d.category     || '';

    resetEditPrivacy();
    const dateInput = document.getElementById('edit-date');
    dateInput.max = ParelMedia.date();
    dateInput.value = d.timestamp?.toDate ? ParelMedia.date(d.timestamp.toDate()) : '';
    dateInput.dataset.original = dateInput.value;

    refreshEditMediaPreview(d);

    document.getElementById('edit-new-preview').style.display    = 'none';
    document.getElementById('edit-media-input').value            = '';
    document.getElementById('edit-upload-wrap').style.display    = 'none';
    document.getElementById('edit-upload-bar').style.width       = '0%';
    const msgEl = document.getElementById('edit-msg');
    msgEl.className = 'edit-msg';
    msgEl.style.display = 'none';

    const saveBtn = document.getElementById('edit-save-btn');
    saveBtn.disabled    = false;
    saveBtn.textContent = 'Opslaan';

    document.getElementById('edit-modal').showModal();
    document.body.style.overflow = 'hidden';
}

function refreshEditMediaPreview(d) {
    const el = document.getElementById('edit-current-media');
    if (editMediaState === 'remove') {
        el.innerHTML = '<span style="font-size:0.85rem;color:var(--muted)">Geen media (verwijderd)</span>';
        return;
    }
    el.innerHTML = mediaPreview(d, true) || '<span style="font-size:0.85rem;color:var(--muted)">Geen media</span>';
}

function releasePreview() {
    for (const id of ['edit-new-img', 'edit-new-video', 'edit-new-audio']) {
        const element = document.getElementById(id);
        element.pause?.();
        if (element.src.startsWith('blob:')) URL.revokeObjectURL(element.src);
        element.removeAttribute('src');
        element.style.display = 'none';
    }
    document.querySelectorAll('#edit-current-media audio, #edit-current-media video').forEach(el => el.pause());
    document.getElementById('edit-upload-wrap').style.display = 'none';
}

function closeEditModal() {
    releasePreview();
    editSelectedFile = null;
    document.getElementById('edit-current-media').replaceChildren();
    document.getElementById('edit-modal').close();
    document.body.style.overflow = '';
    editDocId = null;
}

function onEditOverlayClick(e) {
    if (e.target === document.getElementById('edit-modal')) closeEditModal();
}

function editRemoveMedia() {
    releasePreview();
    editMediaState = 'remove';
    editKind = null;
    document.getElementById('edit-blur-wrap').hidden = true;
    editSelectedFile = null;
    document.getElementById('edit-new-preview').style.display = 'none';
    document.getElementById('edit-media-input').value         = '';
    refreshEditMediaPreview(kpDocsMap[editDocId]);
}

function onEditMediaSelected(e) {
    const file = e.target.files[0];
    if (!file) return;
    const { error, kind } = ParelMedia.check(file);
    if (error) {
        e.target.value = '';
        return showEditMsg(error, 'error');
    }
    releasePreview();
    editSelectedFile = file;
    editKind = kind;
    editMediaState = 'replace';
    const preview = document.getElementById('edit-new-' + (kind === 'image' ? 'img' : kind));
    preview.src = URL.createObjectURL(file);
    preview.style.display = 'block';
    document.getElementById('edit-new-filename').textContent = file.name;
    document.getElementById('edit-new-preview').style.display = 'block';
    document.getElementById('edit-blur-wrap').hidden = kind === 'audio';
    document.getElementById('edit-msg').style.display = 'none';
}

async function saveEdit() {
    const id = editDocId, version = editVersion;
    const saveBtn = document.getElementById('edit-save-btn');
    if (!id || saveBtn.disabled) return;
    const current = () => editDocId === id && editVersion === version;
    const quote = document.getElementById('edit-quote').value.trim();
    const category = document.getElementById('edit-category').value;
    const customer = document.getElementById('edit-customer').value.trim();
    const date = document.getElementById('edit-date');
    if (!quote) return showEditMsg('Vul een quote in.', 'error');
    if (!category) return showEditMsg('Kies een categorie.', 'error');
    if (!date.reportValidity()) return;

    const fields = document.querySelectorAll('#edit-modal input, #edit-modal textarea, #edit-modal select, #edit-modal .btn-edit, #edit-modal .btn-delete');
    fields.forEach(node => node.disabled = true);
    saveBtn.disabled = true;
    saveBtn.textContent = 'Bezig…';
    try {
        const DEL = firebase.firestore.FieldValue.delete();
        const updates = { quote, category, customerName: customer || DEL };
        if (date.value && date.value !== date.dataset.original) {
            updates.timestamp = firebase.firestore.Timestamp.fromDate(new Date(date.value + 'T12:00:00Z'));
        }
        const blurred = document.getElementById('edit-blur').checked;
        if (editMediaState === 'remove') {
            updates.imageUrl = updates.mediaType = updates.blurFaces = DEL;
        } else if (editMediaState === 'replace' && editSelectedFile) {
            saveBtn.textContent = ParelMedia.check(editSelectedFile).action;
            updates.mediaType = editKind;
            updates.blurFaces = editKind === 'audio' ? DEL : blurred;
            updates.imageUrl = await ParelMedia.upload(editSelectedFile,
                document.getElementById('edit-upload-wrap'), document.getElementById('edit-upload-bar'));
            if (!current()) return;
        } else if (!document.getElementById('edit-blur-wrap').hidden && blurred !== !!kpDocsMap[id]?.blurFaces) {
            updates.blurFaces = blurred;
        }
        saveBtn.textContent = 'Opslaan…';
        await fsdb.collection(KP_COLLECTION).doc(id).update(updates);
        if (!current()) return;
        showEditMsg('✓ Wijzigingen opgeslagen', 'success');
        setTimeout(() => { if (current()) closeEditModal(); }, 900);
    } catch (e) {
        if (!current()) return;
        showEditMsg(e.code === 'permission-denied' ? 'Opslaan geweigerd. Controleer de velden en de databaseregels.' :
            'Opslaan mislukt. ' + e.message, 'error');
        fields.forEach(node => node.disabled = false);
        saveBtn.disabled = false;
        saveBtn.textContent = 'Opslaan';
    }
}

function showEditMsg(text, type) {
    const el = document.getElementById('edit-msg');
    el.textContent  = text;
    el.className    = 'edit-msg ' + type;
    el.style.display = 'block';
}

async function resetKlantparelsVotes() {
    if (!confirm('Reset ALLE stemmen van Klantparels? Dit kan niet ongedaan worden gemaakt.')) return;
    try {
        const snapshot = await fsdb.collection(KP_COLLECTION).get();
        const batch    = fsdb.batch();
        snapshot.forEach(doc => batch.update(doc.ref, { votes: 0 }));
        await batch.commit();
        try { localStorage.removeItem('klantparels_vote'); } catch {}
        alert('✓ Stemmen van Klantparels gereset.');
    } catch (e) {
        alert('Reset mislukt: ' + e.message);
    }
}

// ════════════════════════════════════════════════════════════════════
// SLOPIFY
// Ingestuurde nummers staan in Firebase (pending_songs). Goedkeuren zet ze
// in muziek/nummers.json; na de deploy (± 1 min) staan ze op de site.
// ════════════════════════════════════════════════════════════════════
let songsPending = [];
let songsOnline  = [];
let muziekView   = 'pending';
let songTimer    = null;
let songEditId   = null;
let songTekstWas = '';                  // de tekst zoals hij was bij het openen
let songEditBron = 'online';            // 'online' (nummers.json) of 'pending' (Firebase)
let songHoes     = null;                // nieuw gekozen hoes, nog niet geüpload
let artiesten    = {};                  // artiesten.json: profielfoto per artiest
let artiestKeuze = null;                // { k, data }: gekozen foto, nog niet opgeslagen
let nummersRij   = Promise.resolve();   // wijzigingen één voor één, anders botsen de commits

async function bestandApi(pad, opties) {
    if (!githubToken) throw new Error('Log opnieuw in om door te gaan.');
    const resp = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${pad}`, {
        signal: AbortSignal.timeout(25000),
        cache: 'no-store', ...opties,
        headers: { Authorization: `Bearer ${githubToken}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    });
    const data = await resp.json();
    if (!resp.ok) {
        const message = resp.status === 403 ? 'GitHub weigert toegang. Controleer of het token de inhoud mag schrijven.' : data.message || 'GitHub geeft een fout';
        throw Object.assign(new Error(message), { status: resp.status });
    }
    return data;
}

function decodeFile(content) {
    const bytes = Uint8Array.from(atob(content.replace(/\s/g, '')), c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

function encodeFile(content) {
    let binary = '';
    new TextEncoder().encode(content).forEach(b => { binary += String.fromCharCode(b); });
    return btoa(binary);
}

async function leesJson(pad) {
    const data = await bestandApi(pad);
    return { inhoud: JSON.parse(decodeFile(data.content)), sha: data.sha };
}

// Haalt een bestand op, past het aan met `wijzig` en maakt er een commit van
function wijzigJson(pad, bericht, wijzig) {
    const taak = nummersRij.then(async () => {
        const { inhoud, sha } = await leesJson(pad);
        const origineel = JSON.stringify(inhoud);
        const nieuw = wijzig(inhoud) || inhoud;
        if (JSON.stringify(nieuw) === origineel) return nieuw;
        const content = encodeFile(JSON.stringify(nieuw, null, 2) + '\n');
        await bestandApi(pad, { method: 'PUT', body: JSON.stringify({ message: bericht, content, sha }) });
        return nieuw;
    });
    nummersRij = taak.catch(() => {});
    return taak;
}
const wijzigNummers = (bericht, wijzig) => wijzigJson(NUMMERS_PATH, bericht, wijzig).then(n => { songsOnline = n; });

function loadMuziek() {
    rtdb.ref('pending_songs').off();
    document.getElementById('muziek-debug').textContent = '';
    leesJson(ARTIESTEN_PATH)
        .then(r => { artiesten = r.inhoud; renderMuziek(); })
        .catch(e => { document.getElementById('muziek-debug').textContent = `⚠️ artiesten.json: ${e.message}`; });
    leesJson(NUMMERS_PATH)
        .then(r => { songsOnline = r.inhoud; renderMuziek(); })
        .catch(e => { document.getElementById('muziek-debug').textContent = `⚠️ nummers.json: ${e.message}`; });
    rtdb.ref('pending_songs').on('value', snap => {
        songsPending = [];
        snap.forEach(child => {
            const val = child.val();
            if (val && typeof val === 'object') songsPending.push({ ...val, id: child.key });
        });
        clearTimeout(songTimer);
        songTimer = setTimeout(renderMuziek, 600);
    }, err => {
        document.getElementById('muziek-debug').textContent =
            `⚠️ Firebase fout: ${err.message}. Staan de regels uit database.rules.json al live?`;
        renderMuziek();
    });
}

function switchMuziekView(view) {
    muziekView = view;
    ['pending', 'online', 'artiesten', 'rejected'].forEach(v =>
        document.getElementById(`muziektab-${v}`).classList.toggle('active', v === view));
    renderMuziek();
}

// Alleen bestanden van de site zelf of van Cloudinary
function songUrl(u) {
    if (typeof u !== 'string' || /[\\\u0000-\u001f]/.test(u)) return '';
    if (/^\/(?!\/)/.test(u) || /^https:\/\/res\.cloudinary\.com\//.test(u)) return u;
    return '';
}

function renderMuziek() {
    const lijsten = {
        pending:  songsPending.filter(s => s.status === 'pending').sort((a, b) => a.submitted_at - b.submitted_at),
        rejected: songsPending.filter(s => s.status === 'rejected').sort((a, b) => b.submitted_at - a.submitted_at),
        online:   songsOnline.slice().sort((a, b) => b.toegevoegd - a.toegevoegd),
    };
    Object.keys(lijsten).forEach(k => { document.getElementById(`muziekcount-${k}`).textContent = lijsten[k].length; });

    const namen = artiestNamen();
    document.getElementById('muziekcount-artiesten').textContent = namen.size;

    const listEl = document.getElementById('muziek-list');
    if (muziekView === 'artiesten') { listEl.innerHTML = artiestKaarten(namen); return; }
    if (lijsten[muziekView].length === 0) {
        listEl.innerHTML = `<div class="empty-state">${{ pending: 'Geen slop wachtend 🎉', rejected: 'Geen afgekeurde nummers', online: 'Nog niks online' }[muziekView]}</div>`;
        return;
    }
    listEl.innerHTML = lijsten[muziekView].map(s => {
        const id = escHtml(s.id);
        const knoppen = {
            pending:  `<button class="btn-approve" onclick="approveSong(this.closest('.item-card').dataset.key, this)">✓ Goedkeuren</button>
                       <button class="btn-edit"    onclick="openSongModal(this.closest('.item-card').dataset.key)">✏️ Bewerken</button>
                       <button class="btn-reject"  onclick="rejectSong(this.closest('.item-card').dataset.key, this)">✗ Afwijzen</button>`,
            rejected: `<button class="btn-approve" onclick="approveSong(this.closest('.item-card').dataset.key, this)">↩ Alsnog goedkeuren</button>`,
            online:   `<button class="btn-edit"    onclick="openSongModal(this.closest('.item-card').dataset.key)">✏️ Bewerken</button>
                       <button class="btn-delete"  onclick="deleteSong(this.closest('.item-card').dataset.key, this)">🗑 Offline halen</button>`,
        }[muziekView];
        const datum = new Date(s.submitted_at || s.toegevoegd).toLocaleString('nl-NL', { dateStyle: 'medium', timeStyle: 'short' });
        return `<div class="item-card" data-key="${id}">
            ${songUrl(s.cover) ? `<img loading="lazy" class="item-thumb" style="width:72px;height:72px" src="${escHtml(songUrl(s.cover))}" alt="">` : ''}
            <p class="quote-text">${escHtml(s.titel)}</p>
            <div class="item-meta">
                <span class="meta-tag">🎤 ${escHtml(s.artiest)}</span>
                <span class="meta-tag">🎼 ${escHtml(s.genre || 'Onbestemd')}</span>
                <span class="meta-tag">🫠 ${Number(s.slop) || 0}%</span>
                <span class="meta-tag">📅 ${datum}</span>
            </div>
            <audio controls preload="none" src="${escHtml(songUrl(s.audio))}" style="width:100%;margin-bottom:12px"></audio>
            ${s.tekst ? `<details style="margin-bottom:12px;font-size:0.9rem"><summary style="cursor:pointer">Songtekst</summary><div style="white-space:pre-line;margin-top:8px;line-height:1.5">${escHtml(String(s.tekst).replace(/^\[[\d:.,]+\]\s*/gm, ''))}</div></details>` : ''}
            <div class="item-actions">${knoppen}</div>
            <div class="card-status"></div>
        </div>`;
    }).join('');
}

// Zelfde sleutel als in slopify.js, zodat hoofdletters en spaties niet uitmaken
const artiestSleutel = naam => String(naam).trim().toLowerCase();
const artiestNamen = () => {
    const namen = new Map();
    songsOnline.forEach(s => { const k = artiestSleutel(s.artiest); if (!namen.has(k)) namen.set(k, { naam: String(s.artiest).trim(), aantal: 0 }); namen.get(k).aantal++; });
    return namen;
};
const artiestVan = k => (Object.prototype.hasOwnProperty.call(artiesten, k) && artiesten[k]) || {};

function artiestKaarten(namen) {
    if (!namen.size) return '<div class="empty-state">Nog geen artiesten</div>';
    return [...namen].sort((a, b) => a[1].naam.localeCompare(b[1].naam, 'nl')).map(([k, a]) => {
        const nieuw = artiestKeuze && artiestKeuze.k === k ? artiestKeuze.data : '';
        const eigen = songUrl(artiestVan(k).foto), foto = nieuw || eigen || songUrl(artiestVan(k).standaard);
        const rond  = 'width:96px;height:96px;border-radius:50%;flex-shrink:0;background:var(--border)';
        return `<div class="item-card" data-artiest="${escHtml(k)}">
            <div style="display:flex;gap:16px;align-items:center;margin-bottom:12px">
                ${foto ? `<img loading="lazy" src="${escHtml(foto)}" alt="Profielfoto van ${escHtml(a.naam)}" style="${rond};object-fit:cover">`
                       : `<div aria-hidden="true" style="${rond};display:grid;place-items:center;font-size:2rem">🎤</div>`}
                <div>
                    <p class="quote-text" style="margin-bottom:4px">${escHtml(a.naam)}</p>
                    <p style="font-size:0.85rem;color:var(--muted);line-height:1.4">${a.aantal} ${a.aantal === 1 ? 'nummer' : 'nummers'}. ${
                        nieuw ? 'Nieuwe foto, nog wel even opslaan.' : eigen ? 'Eigen profielfoto.' : foto ? 'Standaardportret.' : 'Nog geen foto, de site maakt zelf een portret.'}</p>
                </div>
            </div>
            <div class="item-actions">${nieuw
                ? `<button class="btn-approve" onclick="saveArtiestFoto(this)">✓ Opslaan</button>
                   <button class="btn-edit" onclick="artiestKeuze=null;renderMuziek()">Annuleren</button>`
                : `<button class="btn-edit" onclick="kiesArtiestFoto(this)">🖼️ Andere foto</button>
                   ${eigen ? '<button class="btn-delete" onclick="wisArtiestFoto(this)">🗑 Foto weghalen</button>' : ''}`}</div>
            <div class="card-status"></div>
        </div>`;
    }).join('');
}

let artiestVoor = null;                 // voor wie het bestandsvenster open staat
function kiesArtiestFoto(knop) {
    artiestVoor = knop.closest('.item-card').dataset.artiest;
    document.getElementById('artiest-foto-input').click();
}

async function onArtiestFoto(e) {
    const file = e.target.files[0], k = artiestVoor;
    e.target.value = '';
    if (!file || k === null) return;
    try {
        artiestKeuze = { k, data: await maakVierkant(file) };
        renderMuziek();
    } catch (fout) {
        const kaart = [...document.querySelectorAll('#muziek-list [data-artiest]')].find(c => c.dataset.artiest === k);
        if (!kaart) return;
        kaart.querySelector('.card-status').textContent = fout.message;
        kaart.querySelector('.card-status').className = 'card-status err';
    }
}

function saveArtiestFoto(knop) {
    const keuze = artiestKeuze, naam = artiestNamen().get(keuze.k).naam;
    songActie(keuze.k, knop, '✓ Opgeslagen, over ± 1 minuut op de site', async () => {
        // Lukt het opslaan hierna niet, dan hoeft de foto niet nog eens omhoog
        if (keuze.data.startsWith('data:')) keuze.data = await uploadSongHoes(keuze.data);
        artiesten = await wijzigJson(ARTIESTEN_PATH, `Slopify: profielfoto van ${naam} gewijzigd`, a => { a[keuze.k] = { ...a[keuze.k], foto: keuze.data }; });
        if (artiestKeuze === keuze) artiestKeuze = null;
    });
}

function wisArtiestFoto(knop) {
    const k = knop.closest('.item-card').dataset.artiest, naam = artiestNamen().get(k).naam;
    if (!confirm(`Profielfoto van ${naam} weghalen?`)) return;
    songActie(k, knop, '✓ Weg, over ± 1 minuut ook op de site', async () => {
        artiesten = await wijzigJson(ARTIESTEN_PATH, `Slopify: profielfoto van ${naam} weggehaald`, a => { if (a[k]) delete a[k].foto; });
    });
}

async function songActie(id, knop, klaar, fn) {
    const card   = knop.closest('.item-card');
    const status = card.querySelector('.card-status');
    const knoppen = card.querySelectorAll('.item-actions button');
    knoppen.forEach(b => { b.disabled = true; });
    status.className = 'card-status';
    status.textContent = 'Bezig...';
    try {
        await fn();
        card.classList.add('done');
        status.textContent = klaar;
        status.className = 'card-status ok';
        clearTimeout(songTimer);
        songTimer = setTimeout(renderMuziek, 1200);
    } catch (e) {
        status.textContent = 'Fout: ' + e.message;
        status.className = 'card-status err';
        knoppen.forEach(b => { b.disabled = false; });
    }
}

function approveSong(id, knop) {
    const s = songsPending.find(x => x.id === id);
    if (!s) return;
    songActie(id, knop, '✓ Goedgekeurd, over ± 1 minuut online', async () => {
        if (!songUrl(s.audio)) throw new Error('Geen geldig audiobestand');
        await wijzigNummers(`Slopify: nummer toegevoegd: "${s.titel.substring(0, 50)}"`, nummers => {
            if (nummers.some(n => n.bron === s.id)) return;      // stond er al in
            const basis = s.titel.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').substring(0, 60) || 'nummer';
            let nieuwId = basis;
            for (let i = 2; nummers.some(n => n.id === nieuwId); i++) nieuwId = `${basis}-${i}`;
            nummers.push({
                id: nieuwId, bron: s.id, titel: s.titel, artiest: s.artiest, genre: s.genre || 'Onbestemd',
                slop: Number(s.slop) || 0, duur: Number(s.duur) || 0,
                audio: s.audio, cover: songUrl(s.cover), tekst: s.tekst || '', toegevoegd: Date.now(),
            });
        });
        await rtdb.ref(`pending_songs/${id}`).update({ status: 'approved' });
    });
}

function rejectSong(id, knop) {
    songActie(id, knop, '✗ Afgewezen', () => rtdb.ref(`pending_songs/${id}`).update({ status: 'rejected' }));
}

function deleteSong(id, knop) {
    const s = songsOnline.find(x => x.id === id);
    if (!s || !confirm(`"${s.titel}" offline halen?`)) return;
    songActie(id, knop, '✓ Weg, over ± 1 minuut ook op de site', () =>
        wijzigNummers(`Slopify: nummer verwijderd: "${s.titel.substring(0, 50)}"`, nummers => nummers.filter(n => n.id !== id)));
}

function openSongModal(id) {
    songEditBron = muziekView === 'online' ? 'online' : 'pending';
    const s = (songEditBron === 'online' ? songsOnline : songsPending).find(x => x.id === id);
    if (!s) return;
    songEditId = id;
    songHoes   = null;
    document.getElementById('song-hoes').src = songUrl(s.cover) || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>';
    document.getElementById('song-hoes-info').textContent = 'Een vierkant plaatje werkt het best, max 10 MB.';
    document.getElementById('song-tekst-info').textContent = (songEditBron === 'online' && !s.tekst && !s.tekstBron
        ? 'De AI luistert nu mee en zet de tekst er zo in. Zelf invullen mag ook. '
        : s.tekst && s.tekstBron === 'ai' ? 'Uitgeschreven door AI, dus lees hem even na. Leegmaken en opslaan laat de AI opnieuw luisteren. '
        : songEditBron === 'online' && s.tekstBron === 'ai' ? 'De AI heeft geluisterd, maar hoorde geen tekst. '
        : 'Leeg? Dan schrijft de AI hem uit zodra het nummer online staat. ')
        + 'Een tekst zonder tijden krijgt ze vanzelf, zodat de karaoke meeloopt.';
    ['titel', 'artiest', 'genre', 'slop', 'tekst'].forEach(v => { document.getElementById(`song-${v}`).value = s[v] ?? ''; });
    songTekstWas = document.getElementById('song-tekst').value.trim();
    document.getElementById('song-msg').style.display = 'none';
    document.getElementById('song-save-btn').disabled = false;
    document.getElementById('song-modal').showModal();
    document.body.style.overflow = 'hidden';
}

function closeSongModal() {
    if (!songEditId) return;
    songEditId = null;
    document.getElementById('song-modal').close();
    document.body.style.overflow = '';
}

function songMelding(tekst, soort) {
    const msg = document.getElementById('song-msg');
    msg.textContent = tekst;
    msg.className = `edit-msg ${soort || ''}`;
    msg.style.display = tekst ? 'block' : 'none';
}

// Maakt een plaatje vierkant en klein (600 × 600), zelfde als bij het uploaden op Slopify
function maakVierkant(file) {
    return new Promise((ok, fout) => {
        if (!file.type.startsWith('image/')) return fout(new Error('Dat is geen plaatje.'));
        if (file.size > 10 * 1024 * 1024) return fout(new Error('Plaatje is te groot (max 10 MB).'));
        const img = new Image();
        img.onload = () => {
            const c = document.createElement('canvas'), m = Math.min(img.width, img.height);
            c.width = c.height = 600;
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, 600, 600);          // doorzichtig plaatje: wit in plaats van zwart
            ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 600, 600);
            URL.revokeObjectURL(img.src);
            ok(c.toDataURL('image/jpeg', 0.88));
        };
        img.onerror = () => { URL.revokeObjectURL(img.src); fout(new Error('Je browser kan dit plaatje niet lezen.')); };
        img.src = URL.createObjectURL(file);
    });
}

async function onSongHoes(e) {
    const file = e.target.files[0], id = songEditId;
    e.target.value = '';
    if (!file) return;
    try {
        const data = await maakVierkant(file);
        if (songEditId !== id) return;             // venster is ondertussen gesloten
        songHoes = data;
        document.getElementById('song-hoes').src = songHoes;
        document.getElementById('song-hoes-info').textContent = `Nieuw: ${file.name}. Nog wel even opslaan.`;
        songMelding('');
    } catch (fout) { songMelding(fout.message, 'error'); }
}

async function onSongTekst(e) {
    const file = e.target.files[0], id = songEditId;
    e.target.value = '';
    if (!file) return;
    try {
        const { tekst, metTijd } = await leesSongtekstBestand(file);
        if (songEditId !== id) return;
        document.getElementById('song-tekst').value = tekst;
        document.getElementById('song-tekst-info').textContent = metTijd
            ? '✓ Geladen, met tijden. De karaoke loopt mee. Nog wel even opslaan.'
            : '✓ Geladen, zonder tijden. Die zet de AI er na het opslaan bij. Nog wel even opslaan.';
        songMelding('');
    } catch (fout) { songMelding(fout.message, 'error'); }
}

async function uploadSongHoes(dataUrl) {
    if (typeof CONFIG === 'undefined' || !CONFIG.cloudinaryCloudName) throw new Error('Cloudinary is niet ingesteld');
    const fd = new FormData();
    fd.append('file', dataUrl);
    fd.append('upload_preset', CONFIG.cloudinaryUploadPreset);
    const resp = await fetch(`https://api.cloudinary.com/v1_1/${CONFIG.cloudinaryCloudName}/image/upload`, { method: 'POST', body: fd });
    if (!resp.ok) throw new Error('Plaatje uploaden mislukt');
    return (await resp.json()).secure_url;
}

async function saveSong() {
    const id  = songEditId, bron = songEditBron;
    const val = v => document.getElementById(`song-${v}`).value.trim();
    const btn = document.getElementById('song-save-btn');
    const meld = songMelding;
    if (!val('titel') || !val('artiest')) return meld('Vul een titel en artiest in.', 'error');
    const nieuw = {
        titel: val('titel'), artiest: val('artiest'), genre: val('genre') || 'Onbestemd',
        slop: Math.min(100, Math.max(0, Number(val('slop')) || 0)),
    };
    // Alleen meesturen als hij echt is aangepast: de AI kan hem net hebben ingevuld
    const tekstNieuw = val('tekst') !== songTekstWas;
    if (tekstNieuw) nieuw.tekst = val('tekst');
    btn.disabled = true;
    btn.textContent = 'Bezig...';
    try {
        if (songHoes) {
            // Lukt het opslaan hierna niet, dan hoeft de hoes niet nog eens omhoog
            if (songHoes.startsWith('data:')) { const url = await uploadSongHoes(songHoes); if (songEditId === id) songHoes = url; nieuw.cover = url; }
            else nieuw.cover = songHoes;
        }
        if (bron === 'pending') await rtdb.ref(`pending_songs/${id}`).update(nieuw);
        else await wijzigNummers(`Slopify: nummer bewerkt: "${nieuw.titel.substring(0, 50)}"`, nummers => {
            const n = nummers.find(x => x.id === id);
            if (!n) throw new Error('Dit nummer bestaat niet meer');
            Object.assign(n, nieuw);
            if (tekstNieuw) delete n.tekstBron;      // vanaf nu is het jullie eigen tekst
        });
        meld(bron === 'pending' ? '✓ Opgeslagen. Je kunt het nummer nu goedkeuren.' : '✓ Opgeslagen, over ± 1 minuut op de site', 'success');
        renderMuziek();
        setTimeout(() => { if (songEditId === id) closeSongModal(); }, 1200);
    } catch (e) {
        meld('Opslaan mislukt: ' + e.message, 'error');
        btn.disabled = false;
    }
    btn.textContent = 'Opslaan';
}

async function resetMuziekStats() {
    if (!confirm('Reset ALLE luisterbeurten, hartjes, reacties en topscores van Slopify? Dit kan niet ongedaan worden gemaakt.')) return;
    const mislukt = [];
    for (const tak of ['muziek_stats', 'muziek_reacties', 'muziek_scores']) {
        try { await rtdb.ref(tak).remove(); } catch (e) { mislukt.push(`${tak}: ${e.message}`); }
    }
    alert(mislukt.length ? 'Niet alles is gereset.\n' + mislukt.join('\n') : '✓ Cijfers van Slopify gereset.');
}

// ── Helpers ───────────────────────────────────────────────────────────
function escHtml(str) {
    if (str == null) return '';
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
