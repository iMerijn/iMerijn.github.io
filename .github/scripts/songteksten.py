"""Schrijft songteksten uit voor Slopify en zet er tijden bij voor de karaoke.

Draait in GitHub Actions (.github/workflows/songteksten.yml) zodra er een nummer
online komt. Past alleen muziek/nummers.json aan, en alleen bij nummers die:
  - geen tekst hebben            -> Whisper luistert mee       (tekstBron: "ai")
  - tekst zonder tijden hebben   -> alleen de tijden erbij     (tekstBron: "ai-tijden")
Heeft een nummer al tijden, of een tekstBron, dan blijft het met rust.

  songteksten.py --werk            is er iets te doen? (zonder extra pakketten)
  songteksten.py                   alles doen wat openstaat
  songteksten.py --proef id ...    alleen laten zien, niks opslaan
"""
import base64, difflib, hashlib, json, os, re, sys, tarfile, time, unicodedata, urllib.error, urllib.request
from pathlib import Path

REPO    = os.environ.get('GITHUB_REPOSITORY', 'iMerijn/iMerijn.github.io')
BESTAND = 'muziek/nummers.json'
WORTEL  = Path(__file__).resolve().parents[2]
MODELLEN = Path(os.environ.get('MODELLEN', Path.home() / '.cache/songteksten'))
MAX_AUDIO, MAX_TEKST = 100 * 1024 * 1024, 10000

BRON = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/'
ZANG_MODEL = (BRON + 'source-separation-models/UVR-MDX-NET-Voc_FT.onnx',
              'e411182ce2c53541fefdcc99a8f46f2fe03978eb22038b9497c1d9d95a00fad4')
TIJD_MODEL = (BRON + 'asr-models/sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12.tar.bz2',
              'cdcd0559c7c73efed54209a926e321afc914d046c5fdbf3665f00dc78180e5ed')

TIJD = re.compile(r'^\s*\[\d+:\d+')


# ── nummers.json lezen en schrijven, via dezelfde GitHub-API als Beheer ──────────
def api(pad, methode='GET', data=None):
    verzoek = urllib.request.Request(
        f'https://api.github.com/repos/{REPO}/{pad}', method=methode,
        data=None if data is None else json.dumps(data).encode(),
        headers={'Accept': 'application/vnd.github+json', 'User-Agent': 'songteksten',
                 **({'Authorization': f'Bearer {os.environ["GITHUB_TOKEN"]}'} if os.environ.get('GITHUB_TOKEN') else {})})
    with urllib.request.urlopen(verzoek, timeout=60) as r:
        inhoud = r.read()
    return json.loads(inhoud) if inhoud else None


def lees_nummers():
    d = api(f'contents/{BESTAND}?ref=main')
    return json.loads(base64.b64decode(d['content'])), d['sha']


def heeft_tijden(tekst):
    return any(TIJD.match(r) for r in tekst.splitlines())


def open_werk(nummers):
    return [n for n in nummers if not n.get('tekstBron') and not heeft_tijden(n.get('tekst') or '')]


def bewaar(nummer, tekst, bron):
    """Zet de tekst erin, tenzij iemand hem ondertussen zelf heeft aangepast."""
    for poging in range(6):
        nummers, sha = lees_nummers()
        n = next((x for x in nummers if x['id'] == nummer['id']), None)
        if not n or n.get('tekstBron') or (n.get('tekst') or '') != (nummer.get('tekst') or ''):
            print('  ondertussen aangepast in Beheer, dus niks opgeslagen')
            return False
        n['tekst'], n['tekstBron'] = tekst, bron
        wat = 'songtekst uitgeschreven' if bron == 'ai' else 'tijden bij de songtekst gezet'
        try:
            api(f'contents/{BESTAND}', 'PUT', {
                'message': f'Slopify: {wat}: "{n["titel"][:50]}"', 'branch': 'main', 'sha': sha,
                'content': base64.b64encode((json.dumps(nummers, ensure_ascii=False, indent=2) + '\n').encode()).decode()})
            return True
        except urllib.error.HTTPError as e:
            if e.code not in (409, 422) or poging == 5:
                raise
            time.sleep(2 + poging * 2)          # iemand anders was net eerder


# ── Modellen en geluid ophalen ───────────────────────────────────────────────────
def haal(url, naar, maximum):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'songteksten'}), timeout=120) as r, open(naar, 'wb') as f:
        totaal = 0
        while blok := r.read(1 << 20):
            totaal += len(blok)
            if totaal > maximum:
                raise ValueError('bestand is te groot')
            f.write(blok)


def model(url, som):
    MODELLEN.mkdir(parents=True, exist_ok=True)
    pad = MODELLEN / url.rsplit('/', 1)[1]
    if not pad.exists():
        tijdelijk = pad.with_suffix('.deel')
        haal(url, tijdelijk, 1 << 30)
        with open(tijdelijk, 'rb') as f:
            if hashlib.file_digest(f, 'sha256').hexdigest() != som:
                raise ValueError(f'controlegetal klopt niet: {pad.name}')
        tijdelijk.rename(pad)
    if pad.name.endswith('.tar.bz2'):
        map_ = pad.with_name(pad.name.removesuffix('.tar.bz2'))
        if not (map_ / 'tokens.txt').exists():
            with tarfile.open(pad) as t:
                t.extractall(MODELLEN, filter='data')
        return map_
    return pad


def audiobestand(n):
    url = n['audio']
    if url.startswith('/muziek/'):
        pad = (WORTEL / url.lstrip('/')).resolve()
        if not pad.is_relative_to(WORTEL / 'muziek'):
            raise ValueError('vreemd pad')
        return pad
    if not url.startswith('https://res.cloudinary.com/'):
        raise ValueError('audio staat niet op Cloudinary')
    pad = Path(os.environ.get('RUNNER_TEMP', '/tmp')) / f'{hashlib.sha1(url.encode()).hexdigest()}.audio'
    haal(url, pad, MAX_AUDIO)
    return pad


_scheider = None
def zang(pad):
    """Alleen de stem, 16 kHz mono."""
    global _scheider
    import numpy as np, sherpa_onnx
    from faster_whisper import decode_audio
    if _scheider is None:
        so = sherpa_onnx
        _scheider = so.OfflineSourceSeparation(so.OfflineSourceSeparationConfig(model=so.OfflineSourceSeparationModelConfig(
            uvr=so.OfflineSourceSeparationUvrModelConfig(model=str(model(*ZANG_MODEL))), num_threads=os.cpu_count(), provider='cpu')))
    stereo = np.ascontiguousarray(np.stack(decode_audio(str(pad), sampling_rate=44100, split_stereo=True)))
    uit = _scheider.process(sample_rate=44100, samples=stereo)
    stem = np.asarray(uit.stems[0].data).mean(0).astype('float32')
    # 44,1 naar 16 kHz: eerst alles boven 8 kHz weg, dan de tussenpunten uitrekenen
    f = np.fft.rfft(stem); m = int(round(len(stem) * 16000 / 44100))
    return (np.fft.irfft(f[:m // 2 + 1], m) * (m / len(stem))).astype('float32')


# ── Tijden zoeken bij tekst die we al hebben ─────────────────────────────────────
_ctc = None
def klanken(stem):
    """Per 20 ms de kans op elke letter."""
    global _ctc
    import numpy as np, onnxruntime
    if _ctc is None:
        map_ = model(*TIJD_MODEL)
        letters = {}
        for regel in (map_ / 'tokens.txt').read_text(encoding='utf8').split('\n'):
            teken, _, nr = regel.rpartition(' ')
            if nr.isdigit():
                letters[teken or ' '] = int(nr)
        _ctc = onnxruntime.InferenceSession(str(map_ / 'model.int8.onnx'), providers=['CPUExecutionProvider']), letters
    sessie, letters = _ctc
    BLOK, RAND, uit = 16000 * 20, 16000 * 3, []
    for start in range(0, len(stem), BLOK):
        van = max(0, start - RAND)
        x = stem[van:start + BLOK + RAND]
        if len(x) < 1600:
            break
        x = (x - x.mean()) / (x.std() + 1e-5)
        z = sessie.run(None, {sessie.get_inputs()[0].name: x[None]})[0][0]
        per = len(x) / len(z)
        eerste = int(round((start - van) / per))
        uit.append(z[eerste:eerste + int(round(min(BLOK, len(stem) - start) / per))])
    z = np.concatenate(uit).astype('float64')
    z -= z.max(1, keepdims=True)
    z -= np.log(np.exp(z).sum(1, keepdims=True))
    return z, len(stem) / 16000 / len(z), letters


def te_zingen(regel, taal):
    """Wat er van een regel echt klinkt: cijfers voluit, leestekens weg."""
    from num2words import num2words
    def getal(m):
        try: return f' {num2words(int(m[0]), lang=taal)} '
        except Exception: return ' '
    regel = re.sub(r'\d{1,9}', getal, regel.replace('&', ' en ' if taal == 'nl' else ' and '))
    regel = unicodedata.normalize('NFC', regel.lower()).replace('’', "'")
    return re.sub(r'\s+', ' ', re.sub(r"[^\w' ]|_", ' ', regel)).strip()


VREEMD = -1.6       # wat het per stap kost om gezang over te slaan dat niet in de tekst staat
def lijn_uit(stem, regels, taal='nl'):
    """[(begintijd, score)] per regel, of None als een regel niks zingbaars heeft."""
    import numpy as np
    z, stap, letters = klanken(stem)
    leeg = int(np.bincount(z.argmax(1)).argmax())
    staten, van = [leeg], [-1]                  # tussen regels mag er van alles klinken
    for i, regel in enumerate(regels):
        rij = [letters[c] for c in te_zingen(regel, taal) + ' ' if c in letters]
        if len(rij) < 2:
            continue
        for t in rij:
            staten += [t, leeg]; van += [i, -2]
        van[-1] = -1
    S, V = np.array(staten), np.array(van)
    T, N = len(z), len(S)
    if N < 3 or N // 2 > T:
        return [None] * len(regels)
    stil, los = S == leeg, V == -1
    zelfde = np.zeros(N, bool); zelfde[2:] = S[2:] == S[:-2]
    D = np.full(N, -1e18); D[0] = max(z[0, leeg], VREEMD); D[1] = z[0, S[1]]
    terug = np.zeros((T, N), 'int8')
    for t in range(1, T):
        keus = np.stack([D, np.r_[-1e18, D[:-1]], np.where(stil | zelfde, -1e18, np.r_[-1e18, -1e18, D[:-2]])])
        k = keus.argmax(0); terug[t] = k
        D = keus[k, np.arange(N)] + np.where(los, np.maximum(z[t, leeg], VREEMD), z[t, S])
    j = N - 1 if D[-1] > D[-2] else N - 2
    begin, punten = {}, {}
    for t in range(T - 1, -1, -1):
        if V[j] >= 0:
            begin[V[j]] = t * stap
            punten.setdefault(V[j], []).append(z[t, S[j]])
        j -= int(terug[t, j])
    return [(begin[i], float(np.mean(punten[i]))) if i in begin else None for i in range(len(regels))]


def met_tijd(t, regel):
    t = max(0, round(t, 2))
    return f'[{int(t // 60):02d}:{t % 60:05.2f}] {regel}'


# ── Tekst uitschrijven ───────────────────────────────────────────────────────────
_whisper = None
VERZINSELS = re.compile(r'amara\.org|ondertitel|subtitle|tv gelderland|bedankt voor het kijken|thank(s| you) for watching|\bwww\.|abonneer|beeld en geluid|^\W*(ze zingen|hij zingt|zij zingt)\W*$|^\W*((zang|gezang|muziek|applaus|gelach|music|singing|applause)( en | and |\W)*)+$', re.I)


def schrijf_uit(stem):
    """[(begintijd, regel)] zoals Whisper het hoort. Bewust zonder titel of artiest als
    hint: die typt hij dan over op plekken waar ze niet gezongen worden."""
    global _whisper
    import numpy as np
    from faster_whisper import WhisperModel
    if _whisper is None:
        _whisper = WhisperModel('large-v3', device='cpu', compute_type='int8', cpu_threads=os.cpu_count(), download_root=str(MODELLEN / 'whisper'))
    taal, kans, _ = _whisper.detect_language(stem, language_detection_segments=5, language_detection_threshold=0.9)
    if kans < 0.8:
        taal = 'nl'                             # bij twijfel, want half Engels is hier normaal
    hard = float(np.sqrt(np.mean(stem ** 2)))
    def klinkt(a, b):
        x = stem[int(a * 16000):int(max(b, a + 0.3) * 16000)]
        return len(x) and float(np.sqrt(np.mean(x ** 2))) > hard * 0.12

    def luister(van, tot, **opties):
        stukken, _ = _whisper.transcribe(
            stem[int(van * 16000):int(tot * 16000)], language=taal, beam_size=5, word_timestamps=True,
            condition_on_previous_text=False, **opties)
        regels = []
        for s in stukken:
            if VERZINSELS.search(s.text.strip()) or s.avg_logprob < -1.2:
                continue
            nu = []
            for w in s.words:
                lengte = sum(len(x.word) for x in nu)
                if nu and (w.start - nu[-1].end > 0.6 or re.search(r'[.!?…]$', nu[-1].word)
                           or (nu[-1].word.endswith(',') and lengte > 24) or (lengte > 34 and w.word.strip()[:1].isupper()) or lengte > 60):
                    regels.append(nu); nu = []
                nu.append(w)
            if nu:
                regels.append(nu)
        uit = []
        for nu in regels:
            tekst = ''.join(w.word for w in nu).strip()
            a, b = van + nu[0].start, van + nu[-1].end
            if re.search(r'\w', tekst) and klinkt(a, b):
                uit.append((a, tekst[:1].upper() + tekst[1:], b, sum(w.probability for w in nu) / len(nu)))
        return uit

    einde = len(stem) / 16000
    regels = luister(0, einde, hallucination_silence_threshold=2)
    print(f'  eerste keer: {len(regels)} regels in het {taal}', flush=True)
    # Whisper slaat soms een heel couplet over. Is er in een gat wel gezongen, dan nog
    # een keer, in korte stukjes die beginnen en eindigen waar het even stil is.
    def rustpunt(rond):
        return min((rond + d / 4 for d in range(-12, 13)), key=lambda t: float(np.mean(stem[int((t - .15) * 16000):int((t + .15) * 16000)] ** 2)))
    grenzen = [0] + [x for a, _, b, _ in regels for x in (a, b)] + [einde]
    for van, tot in zip(grenzen[::2], grenzen[1::2]):
        gezongen = sum(klinkt(t, t + 1) for t in range(int(van), int(tot)))
        if tot - van < 7 or gezongen < 4:
            continue
        knippen = [van]
        while tot - knippen[-1] > 18:
            knippen.append(rustpunt(knippen[-1] + 14))
        extra = []
        for a, b in zip(knippen, knippen[1:] + [tot]):
            if sum(klinkt(t, t + 1) for t in range(int(a), int(b))) > 1:
                extra += [r for r in luister(a, b, no_speech_threshold=None) if a <= r[0] < b and r[3] > 0.35]
        print(f'  gat {van:.0f}-{tot:.0f} s, {gezongen} s zang: {len(extra)} regels erbij', flush=True)
        regels += extra
    regels.sort(key=lambda r: r[0])
    return [(a, t) for (a, _, _, _), t in zip(regels, eensgezind(regels))], taal


def eensgezind(regels):
    """Herhaalde regels (een refrein) krijgen overal de versie die het best verstaan is."""
    kaal = [re.sub(r'\W+', ' ', r[1].lower()).strip() for r in regels]
    uit = []
    for i in range(len(regels)):
        lijkt = [(j, difflib.SequenceMatcher(None, kaal[i], kaal[j], autojunk=False).ratio()) for j in range(len(regels))]
        groep = [j for j, op in lijkt if op >= 0.8] if len(kaal[i]) > 14 else [i]
        # Meeste stemmen gelden, en bij gelijke stand de zekerste
        beste = max(groep, key=lambda j: (sum(kaal[j] == kaal[k] for k in groep), regels[j][3]))
        uit.append(regels[beste][1])
    return uit


def verwerk(n):
    t0 = time.time()
    stem = zang(audiobestand(n))
    print(f'  zang losgehaald ({time.time() - t0:.0f} s)', flush=True)
    tekst = (n.get('tekst') or '').strip()
    if tekst:
        regels = [r.strip() for r in tekst.splitlines()]
        gevonden = lijn_uit(stem, regels)
        goed = [g for g in gevonden if g]
        score = sum(g[1] for g in goed) / len(goed) if goed else -99
        print(f'  uitgelijnd, score {score:.2f} ({time.time() - t0:.0f} s)', flush=True)
        if score < -3.6:                        # kloppende tekst zit rond -2,5, een verkeerde onder -4
            print('  de tekst past niet bij de zang, dus die blijft zoals hij was')
            return tekst, 'ai-tijden'
        # Een regel zonder klanken ("...") krijgt de tijd van de regel erna; witregels vallen weg
        uit, straks = [], None
        for r, g in reversed(list(zip(regels, gevonden))):
            straks = g[0] if g else straks
            if r:
                uit.append(met_tijd(straks if straks is not None else len(stem) / 16000, r))
        return '\n'.join(reversed(uit)), 'ai-tijden'

    gehoord, taal = schrijf_uit(stem)
    print(f'  {len(gehoord)} regels gehoord in het {taal} ({time.time() - t0:.0f} s)', flush=True)
    if not gehoord:
        return '', 'ai'
    # Whisper zit er met zang vaak een halve seconde naast. De letters zelf zijn preciezer.
    uit, vorige = [], 0
    for (t, r), g in zip(gehoord, lijn_uit(stem, [r for _, r in gehoord], taal)):
        vorige = max(vorige, g[0] if g and abs(g[0] - t) < 2.5 else t)
        uit.append(met_tijd(vorige, r))
    while len('\n'.join(uit)) > MAX_TEKST:
        uit.pop()
    return '\n'.join(uit), 'ai'


def main():
    if '--werk' in sys.argv:
        werk = open_werk(lees_nummers()[0])
        print('\n'.join(n['titel'] for n in werk) or 'Niks te doen.')
        if os.environ.get('GITHUB_OUTPUT'):
            with open(os.environ['GITHUB_OUTPUT'], 'a') as f:
                f.write(f'werk={"ja" if werk else "nee"}\n')
        return
    if '--proef' in sys.argv:
        ids = sys.argv[sys.argv.index('--proef') + 1:]
        nummers = lees_nummers()[0]
        for n in ([x for x in nummers if x['id'] in ids] if ids else open_werk(nummers)):
            print(f'\n## {n["titel"]}', flush=True)
            if heeft_tijden(n.get('tekst') or ''):
                n['tekst'] = ''                 # doen alsof er nog niks is, om te kunnen vergelijken
            print(verwerk(n)[0], flush=True)
        return
    fout, klaar = set(), 0
    # Steeds opnieuw kijken: er kan ondertussen een nummer bijgekomen zijn
    while werk := [n for n in open_werk(lees_nummers()[0]) if n['id'] not in fout]:
        n = werk[0]
        print(f'\n## {n["titel"]}', flush=True)
        try:
            tekst, bron = verwerk(n)
            if bewaar(n, tekst, bron):
                klaar += 1
                # Commits van een workflow starten zelf geen deploy, dus dat doen we hier
                api('actions/workflows/deploy.yml/dispatches', 'POST', {'ref': 'main'})
                print('  opgeslagen', flush=True)
        except Exception as e:
            fout.add(n['id'])
            print(f'::error::{type(e).__name__}: {str(e)[:300]}'.replace('\n', ' '), flush=True)
    print(f'\nKlaar: {klaar} bijgewerkt, {len(fout)} mislukt.')
    sys.exit(1 if fout else 0)


if __name__ == '__main__':
    main()
