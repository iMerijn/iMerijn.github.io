import { icon } from './icons.js';
import { levels, worlds, skins, preciseTime } from './data.js';
import { countStars } from './storage.js';

export const points = n => new Intl.NumberFormat('nl-NL').format(n);
const stars = n => '<span class="stars" aria-label="'+n+' van 3 sterren">'+
  [1,2,3].map(i=>icon(i<=n?'star':'empty')).join('')+'</span>';
const total = n => '<span class="total">'+icon('star')+n+'/72</span>';
const banner = world => 'style="--image:url(./art/'+world.id+'.webp);--accent:'+world.color+'"';
const close = '<button class="pixel-btn soft square" data-action="back" aria-label="Sluiten">'+icon('close')+'</button>';
const title = (text,extra='') => '<header><h2 id="dialog-title">'+text+'</h2>'+extra+close+'</header>';
const button = (action,text,symbol='',style='',value='') =>
  '<button class="pixel-btn '+style+'" data-action="'+action+'" data-value="'+value+'">'+
  (symbol?icon(symbol):'')+text+'</button>';
const home = () => button('home','Hoofdmenu','home');
const copy = () => button('copy','Score kopiëren','share');
const focus = 'primary default';
const label = text => '<div class="label">'+text+'</div>';
const actions = (...buttons) => '<div class="buttons">'+buttons.join('')+'</div>';
const tagline = text => '<p class="tagline">'+text+'</p>';

export function levelPanel(profile,page) {
  const w = worlds[page];
  const cards = levels.filter(l => l.world===page).map(level => {
    const i = level.index, r=profile.records[i], open=profile.unlocked(i);
    const status = r ? preciseTime(r.time) : level.boss ? 'Eindbaas' : 'Level '+level.number;
    return '<button class="level-card '+(open?'open':'locked')+(open && i===profile.next?' current':'')+
      '" data-action="start" data-value="'+i+'" '+(open?'':'disabled')+'>'+
      '<span class="level-no">'+level.number+'</span><span class="level-info"><strong>'+level.title+'</strong>'+
      '<span class="status">'+(open?stars(countStars(r)):icon('lock'))+
      '<small>'+(open?status:'Vergrendeld')+'</small></span></span>'+(open?icon('right'):'')+'</button>';
  }).join('');
  return title('Levels',total(profile.stars))+
    '<div class="world-banner" '+banner(w)+'>'+
      '<button class="pixel-btn square" aria-label="Vorige wereld" data-action="page" data-value="-1">'+icon('right')+'</button>'+
      '<div>'+label('Wereld '+(page+1)+' / 6')+'<h3>'+w.name+'</h3></div>'+
      '<button class="pixel-btn square" aria-label="Volgende wereld" data-action="page" data-value="1">'+icon('right')+'</button>'+
    '</div><div class="world-nav">'+worlds.map((v,i)=>
      '<button aria-label="'+v.name+'" aria-pressed="'+(page===i)+'" data-action="world" data-value="'+i+'"><i style="--accent:'+v.color+'"></i></button>'
    ).join('')+'</div><div class="levels-grid">'+cards+'</div>'+
    tagline(profile.unlocked(page*4) ? w.intro : 'Haal eerst level '+levels[page*4-1].number+' om deze wereld te openen.');
}

export function collectionPanel(profile,tab) {
  const badges=profile.badges();
  const tabs=['Quotes '+profile.completed+'/24','Jekko','Badges '+badges.filter(b=>b[2]).length+'/'+badges.length];
  const nav = '<div class="tabs">'+tabs.map((name,i)=>
    '<button data-action="tab" data-value="'+i+'" aria-pressed="'+(i===tab)+'">'+name+'</button>').join('')+'</div>';
  let content;
  if (tab===0) {
    content = '<div class="scroll-list" tabindex="0">'+levels.map((l,i) => {
      const open=!!profile.records[i];
      return '<div class="article '+(open?'':'muted')+'"><b>'+l.number+'</b>'+
        (open?'<q>'+l.quote+'</q>'+stars(countStars(profile.records[i])):'<span>'+l.title+'</span>'+icon('lock'))+'</div>';
    }).join('')+'</div>'+
      '<a class="source" href="/quotes/" target="_blank" rel="noopener">Naar alle EXIT Toys-quotes ↗</a>';
  } else if (tab===1) {
    content='<div class="skins">'+skins.map((s,i) => {
      const open=profile.stars>=s.cost, selected=profile.options.skin===i;
      return '<button class="skin" data-action="skin" data-value="'+i+'" '+(!open?'disabled':'')+' aria-pressed="'+selected+'">'+
        '<canvas data-skin="'+i+'" aria-hidden="true"></canvas><b>'+s.name+'</b>'+
        '<span>'+(open ? selected?icon('check')+' Gekozen':'Kiezen' : icon('star')+' '+s.cost)+'</span></button>';
    }).join('')+'</div>'+tagline('Met sterren speel je nieuwe outfits vrij. Je houdt al je sterren.');
  } else {
    content='<div class="scroll-list" tabindex="0">'+badges.map(([name,description,open])=>
      '<div class="article '+(open?'':'muted')+'">'+icon(open?'star':'lock')+
      '<div><strong>'+name+'</strong><p>'+description+'</p></div>'+(open?icon('check'):'')+'</div>').join('')+'</div>';
  }
  return title('Collectie',total(profile.stars))+nav+content;
}

export function dailyPanel(profile,day) {
  const best = profile.daily[day.date];
  const list=day.levels.map(i=>{
    const level=levels[i], w=worlds[level.world];
    return '<div class="day-stage" '+banner(w)+'>'+label(level.number+' · '+(level.boss?'Eindbaas':w.name))+
      '<strong>'+level.title+'</strong></div>';
  }).join('');
  return title('Dagrun')+tagline('Drie levels op rij, voor iedereen dezelfde route. Morgen een nieuwe kans op een ander parcours.')+
    '<div class="day-stages">'+list+'</div>'+
    '<p class="personal">'+(best?'Jouw beste score vandaag · '+points(best.score)+' punten<br>Snelste tijd · '+preciseTime(best.time):
      'Je eerste poging van vandaag. Hoeveel punten pak je?')+'</p>'+
    actions(button('daily-start','Start dagrun','time',focus))+
    tagline('Deze scores tellen apart. Je avontuur blijft bewaard.');
}

export function settingsPanel(profile,storageOK) {
  const control = (key,name,detail) =>
    '<button class="setting" data-action="option" data-value="'+key+'" aria-pressed="'+profile.options[key]+'">'+
      '<span><strong>'+name+'</strong><small>'+detail+'</small></span><i>'+(profile.options[key]?'Aan':'Uit')+'</i></button>';
  return title('Instellingen')+'<div class="settings">'+
    control('sound','Geluid','Alles aan of uit met M')+
    control('music','Muziek','Een eigen chiptune per wereld')+
    control('effects','Geluidseffecten','Sprongen, parels en treffers')+
    control('slow','Rustig spelen','Speel op 75% van de normale snelheid')+
    control('ghost','Persoonlijk spook','Race tegen je snelste run tot 3 minuten')+
    control('reduced','Minder beweging','Geen schermschokken en losse deeltjes')+
    '</div>'+tagline(storageOK?'Je voortgang en instellingen staan in deze browser.':'Opslag is geblokkeerd of vol. Je voortgang blijft alleen in deze sessie bewaard.');
}

export function helpPanel(touch) {
  const rows = [
    ['Lopen','← → of A D','Linkerduim','Stick / D-pad'],
    ['Springen','Spatie, ↑ of W','Pijl omhoog','A / ×'],
    ['Dash','Shift of X','Dubbele pijl','X / □'],
    ['Pauze','Esc of P','Pauzeknop','Start'],
  ];
  return title('Zo speel je')+
    '<div class="help-text"><p>'+icon('quote')+'<span><b>Red de quote.</b> Volg de vonken naar rechts. Verzamel twee gouden quotedelen en vul bij de brievenbus het ontbrekende woord in.</span></p>'+
    '<p>'+icon('jump')+'<span><b>Houd vast voor hoogte.</b> Spring in de lucht nog eens. Land op vijanden of dash erdoorheen. Zo versla je ook elke eindbaas.</span></p>'+
    '<p>'+icon('heart')+'<span><b>Neem koffie voor een schild.</b> Snel na elkaar zijn vonken tot 30 punten waard. Vijftien vonken geven een hart. Bij een val ga je terug naar de vlag. Zijn je hartjes op, dan kost dat vijf seconden.</span></p>'+
    '<p>'+icon('star')+'<span><b>Drie sterren per level.</b> Eén voor de quote, één voor alle drie de blauwe parels en één voor een run zonder schade én direct het juiste antwoord.</span></p></div>'+
    '<table class="controls"><thead><tr><th></th><th>'+(touch?'Aanraken':'Toetsen')+'</th><th>Controller</th></tr></thead><tbody>'+
    rows.map(row=>'<tr><th>'+row[0]+'</th><td>'+row[touch?2:1]+'</td><td>'+row[3]+'</td></tr>').join('')+
    '</tbody></table>'+tagline('Vastgelopen? In het pauzemenu kun je een foutloos voorbeeld bekijken.');
}

export function pausePanel(run,day) {
  const {level,rush}=run;
  const prefix=rush?'Bazenstrijd · '+(rush.cleared+1)+'/6':(day?'Dagrun '+(day.position+1)+'/3 · ':'')+'Level '+level.number;
  return title('Pauze')+
    '<div class="pause-banner" '+banner(worlds[level.world])+'>'+label(prefix)+
    '<h3>'+(rush?worlds[level.world].boss:level.title)+'</h3></div>'+
    actions(button('resume','Verder spelen','play',focus))+
    actions(button('retry',rush?'Hele serie':'Opnieuw','reset'),button('demo','Voorbeeld','play'))+
    actions(button('settings','Instellingen','gear'),button('help','Uitleg','help'))+
    actions(home());
}

export function quizPanel(level,answers,rush) {
  const quiz = level.a+level.b+'<span class="blank">…</span>'+level.tail;
  const heading=rush?'Bazenstrijd · '+worlds[level.world].boss:'Level '+level.number+' · '+level.title;
  const hint=rush?'Meteen goed? Dan krijg je een hartje terug als je er een mist.':'Kies het ontbrekende stukje uit de originele quote.';
  return label(heading)+'<h2 id="dialog-title">Maak de quote af</h2>'+
    '<blockquote>'+quiz+'</blockquote><div class="answers">'+answers.map((answer,i)=>
      '<button class="pixel-btn" data-action="answer" data-value="'+i+'"><kbd>'+(i+1)+'</kbd><span>'+answer+'</span></button>'
    ).join('')+'</div><p id="feedback" aria-live="polite">'+hint+'</p>';
}

export function fightPanel(run,rush,result) {
  const extra=run.wrong ? 'Deze keer geen herstel.' : run.hearts<rush.hearts ? 'Eén hartje terug!' : 'Meteen goed! Alle hartjes vol.';
  return '<div class="reward" aria-label="'+rush.hearts+' hartjes">'+icon('heart').repeat(rush.hearts)+'</div>'+
    label('Bazenstrijd · '+rush.cleared+' / 6')+
    '<h2 id="dialog-title">'+worlds[run.level.world].boss+' verslagen!</h2>'+
    '<blockquote>“'+run.level.quote+'”</blockquote>'+
    '<div class="stats"><span>'+icon('time')+preciseTime(rush.time)+'</span><span>'+points(rush.score)+' pt</span></div>'+
    '<p class="earned">'+extra+(result.saved?'':' Alleen deze sessie bewaard.')+'</p>'+
    actions(button('next',rush.done?'Eindscore':'Volgende baas','play',focus))+actions(home());
}

export function rushEndPanel(rush,record) {
  const won=rush.done;
  const text=won?'Alle zes verslagen!':'Hartjes op!';
  const tip=won ? rush.correct+' van de 6 quotes in één keer goed.' :
    worlds[rush.level.world].boss+' was je te snel af. Gebruik een dash om door aanvallen heen te komen.';
  return '<div class="pause-banner'+(won?' ending':'')+'" '+banner(worlds[won?5:rush.cleared])+'>'+
    label('Bazenstrijd · '+rush.cleared+' / 6')+'<h2 id="dialog-title">'+text+'</h2></div>'+
    '<p class="final-score">'+points(rush.score)+' punten</p>'+tagline(tip)+
    (record?'<p class="personal">Beste serie · '+record.cleared+'/6 · '+points(record.score)+' pt · '+preciseTime(record.time)+'</p>':'')+
    actions(button('rush','Nog een keer','reset',focus))+
    actions(button('arena','Arena','bolt'),home());
}

function stats(time,score,gems,max=3) {
  return '<div class="stats"><span>'+icon('time')+preciseTime(time)+'</span><span>'+icon('gem')+gems+'/'+max+
    '</span><span>'+points(score)+' pt</span></div>';
}

export function wonPanel(run,result,day) {
  const {level}=run;
  const last = level.index===levels.length-1;
  const next = day ? day.position===2 ? 'Eindscore' : 'Volgende ronde' : last ? 'Naar de finale' : 'Volgend level';
  const hints=[];
  if(run.gems<3) hints.push('Pak alle drie de parels');
  if(run.wrong || run.misses) hints.push('Speel zonder schade en kies meteen goed');
  const extra = (!result.saved ? 'Opslag niet beschikbaar. ' : '')+
    (result.unlock ? 'Nieuwe outfit · '+result.unlock : result.badge ? 'Badge verdiend · '+result.badge :
      result.high ? 'Nieuw puntenrecord!' : run.stars===3 ? 'Foutloos én alle parels!' : (hints[0]+' voor een extra ster.'));
  return '<div class="reward">'+stars(run.stars)+'</div>'+label((day?'Dagrun '+(day.position+1)+'/3 · ':'')+'Level '+level.number)+
    '<h2 id="dialog-title">'+(level.boss?'Baas verslagen!':'Quote gered!')+'</h2>'+
    '<blockquote>“'+level.quote+'”</blockquote>'+stats(run.time,run.score,run.gems)+
    '<p class="earned">'+extra+'</p>'+actions(button('next',next,'play',focus))+
    actions(button('retry','Opnieuw','reset'),day?home():button('levels','Levels','map'))+
    (day?'':actions(home(),copy()));
}

export function victoryPanel(profile,day) {
  const time=day ? day.time : profile.records.reduce((s,r)=>s+(r?.time||0),0);
  const score=day ? day.score : profile.records.reduce((s,r)=>s+(r?.score||0),0);
  return '<div class="ending" '+banner(worlds[5])+'>'+label(day?'Dagrun voltooid':'Houston... We\'ve got a go')+
    '<h2 id="dialog-title">'+(day?'Drie op een rij!':'De DNSSEC doet het!')+'</h2></div>'+
    '<p class="final-score">'+points(score)+' punten</p>'+
    tagline(day ? 'Drie quotes gered in '+preciseTime(time)+' · '+day.gems+'/9 parels.' :
      'Jekko heeft alle 24 quotes bezorgd. Je hebt '+profile.stars+' van de 72 sterren. De score telt je beste resultaten per level op.')+
    actions(button(day?'daily':'collection',day?'Nieuwe poging':'Mijn collectie',day?'reset':'book',focus))+
    actions(home(),copy());
}

export function arenaPanel(profile,touch) {
  const card=(action,world,name,description,hint)=>
    '<button data-action="'+action+'" '+banner(worlds[world])+'>'+
    '<span class="preview"><canvas width="114" height="74" data-preview="'+action+'" aria-hidden="true"></canvas></span>'+
    '<b>'+name+icon('right')+'</b><span>'+description+'</span><small>'+hint+'</small></button>';
  const best=profile.rushBest;
  return title('Arena')+'<div class="match-options">'+
    card('solo',2,'Solo','Spring tegen het juiste woord. Na drie goede antwoorden gaat het tempo omhoog. Je hebt drie hartjes.',
      profile.soloBest?'Record · '+points(profile.soloBest)+' punten':touch?'Lopen en springen':'← → en spatie of A D en W')+
    card('duel',3,'Kantoorduel','Spring als eerste tegen het juiste woord. Mis? De ander scoort. Tot vijf punten of twaalf rondes.',
      touch?'Speler 1 links · Speler 2 rechts':'1P · A D W &nbsp; / &nbsp; 2P · ← → ↑')+
    card('rush',5,'Bazenstrijd','Versla zes bazen met drie hartjes. Maak een quote meteen goed af om een hartje terug te krijgen.',
      best?'Record · '+best.cleared+'/6 · '+points(best.score)+' pt':'Spring of dash tegen de baas')+
    '</div>'+tagline('36 EXIT Toys-quotes. Je scores staan los van je avontuur.');
}

export function matchPausePanel(match) {
  return title('Pauze')+label(match.duo?'Kantoorduel':'Quote-arena · Solo')+
    tagline('Ga onder het juiste antwoord staan en spring ertegenaan.')+
    actions(button('ring-resume','Verder spelen','play',focus))+
    actions(button('ring-retry','Opnieuw','reset'),home());
}

export function matchEndPanel(match,record,saved) {
  const [a,b]=match.scores;
  const outcome=a===b?'Gelijkspel!':'Speler '+(a>b?'1':'2')+' wint!';
  return label(match.duo?'Kantoorduel':'Quote-arena · Solo')+
    '<h2 id="dialog-title">'+(match.duo?outcome:record?'Nieuw record!':'Shift voorbij!')+'</h2>'+
    '<div class="final-score"'+(match.duo || record?' data-celebrate':'')+'>'+(match.duo?a+' – '+b:points(a)+' punten')+'</div>'+
    tagline(match.duo?'Gespeelde rondes · '+match.round:match.right+' van de '+match.round+' quotes goed.'+
      (saved?'':' De score blijft alleen deze sessie bewaard.'))+
    actions(button('ring-retry','Nog een keer','reset',focus))+
    actions(button('arena','Arena','bolt'),home());
}
