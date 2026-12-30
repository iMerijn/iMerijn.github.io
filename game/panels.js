import { huntModes, huntWorlds } from './hunt.js';
import { crew, heroes, styles, styleOf } from './crew.js';
import { icon } from './icons.js';
import { chapter, isFinale, worldPages, levels, tour, worlds, skins, preciseTime } from './data.js';
import { countStars } from './storage.js';
import { nextStar, remaining } from './lessons.js';

export const points = n => new Intl.NumberFormat('nl-NL').format(n);
export const stars = n => '<span class="stars" role="img" aria-label="'+n+' van 3 sterren">'+
  [1,2,3].map(i=>icon(i<=n?'star':'empty')).join('')+'</span>';
const total = (n,max=72) => '<span class="total">'+icon('star')+n+'/'+max+'</span>';
const banner = world => 'style="--image:url(./art/'+world.id+'.webp);--accent:'+world.color+'"';
const close = '<button class="pixel-btn soft square" data-action="back" aria-label="Sluiten">'+icon('close')+'</button>';
export const title = (text,extra='') => '<header><h2 id="dialog-title">'+text+'</h2>'+extra+close+'</header>';
export const button = (action,text,symbol='',style='',value='') =>
  '<button class="pixel-btn '+style+'" data-action="'+action+'" data-value="'+value+'">'+
  (symbol?icon(symbol):'')+text+'</button>';
const home = () => button('home','Hoofdmenu','home');
const copy = () => button('copy','Score kopiëren','share');
const focus = 'primary default';
const label = text => '<div class="label">'+text+'</div>';
export const actions = (...buttons) => '<div class="buttons">'+buttons.join('')+'</div>';
export const tagline = text => '<p class="tagline">'+text+'</p>';

const mini = (id,second=false) => '<canvas data-hero="'+id+'" '+(second?'data-second ':'')+'aria-hidden="true"></canvas>';
export function changeHero(profile,second=false) {
  const id=second?profile.options.partner:profile.options.hero;
  return button('crew',mini(id,second)+(second?'2P · ':'1P · ')+crew[id].short+icon('right'),'','swap',second?'partner':'hero');
}

function crownIcon(profile,id) {
  const crown=profile.crown(id);
  return crown?icon(crown==='diamond'?'diamond':'crown'):'';
}

function crownLabel(profile,id) {
  const n=profile.heroWins(id);
  if(n<3) return n+'/3 Tourlevels voor je kroon';
  return crownIcon(profile,id)+(n===tour.length?' Diamanten kroon': ' '+n+'/12 voor diamant');
}

export function crewPanel(profile,slot,saved,fromHome=false) {
  const id=profile.options[slot], hero=crew[id];
  const seat=(key,name)=>'<button data-action="seat" data-value="'+key+'" aria-pressed="'+(slot===key)+'">'+
    name+' · '+crew[profile.options[key]].short+'</button>';
  return title('Kies je personage')+
    '<div class="tabs seats">'+seat('hero','Speler 1')+seat('partner','Speler 2')+'</div>'+
    '<div class="lineup" style="--hero:'+hero.color+'">'+
      '<div class="showcase" aria-live="polite">'+
        '<div class="pedestal" style="--image:url(./art/'+hero.scene+'.webp)">'+
        '<canvas width="112" height="70" id="featured" aria-hidden="true"></canvas></div>'+
        '<div class="bio"><h3>'+hero.name+'</h3>'+
          '<b>'+icon('bolt')+' '+hero.power+'</b><p>'+hero.detail+'</p>'+
          '<small>'+crownLabel(profile,id)+'</small>'+
          '<button class="choose-style" data-action="styles">Stijl · '+styles[id][styleOf(profile.options,id,slot==='partner')].name+icon('right')+'</button></div></div>'+
      '<div class="roster">'+heroes.map(key=>{
        const chosen=id===key;
        return '<button data-action="hero" data-value="'+key+'" aria-pressed="'+chosen+'" aria-label="'+crew[key].name+'">'+
          mini(key,slot==='partner')+'<span>'+crew[key].short+'</span>'+(chosen?icon('check'):'')+crownIcon(profile,key)+'</button>';
      }).join('')+'</div></div>'+
    (fromHome?
      actions('<button class="pixel-btn surprise" data-action="random" title="Verras me" aria-label="Verras me">'+icon('reset')+'</button>',
        button('back','Klaar','check','default'),
        slot==='hero'?button('tour','Naar Tour','bolt','primary'):button('arena','Arena','bolt','primary')):
      actions(button('random','Verras me','reset'),button('back','Klaar','check',focus)))+
    tagline(!saved?'Je keuze blijft alleen deze sessie bewaard.':slot==='partner'?
      'Speler 2 doet mee in Kantoorduel, Pareljacht en Sprint. Bij een race tegen de computer kies je hier je tegenstander.':
      'Je kunt overal met je held spelen. Gebruik de speciale kracht in de Tour, de Heldenstrijd, Sprint, Eindeloos en je eigen levels.');
}

export function stylePanel(profile,slot,saved) {
  const id=profile.options[slot], classic=id==='jekko';
  const chosen=styleOf(profile.options,id,slot==='partner');
  return title('Kies je stijl',total(classic?profile.stars:profile.tourStars,classic?72:36))+
    label((slot==='partner'?'2P · ':'1P · ')+crew[id].name)+
    '<div class="skins wardrobe">'+styles[id].map(({cost,name},i)=>{
      const open=profile.canWear(id,i);
      return '<button class="skin" data-action="style" data-value="'+i+'" '+(open?'':'disabled')+' aria-pressed="'+(i===chosen)+'">'+
        '<canvas data-hero="'+id+'" data-look="'+i+'" aria-hidden="true"></canvas><b>'+name+'</b>'+
        '<span>'+(open?chosen===i?icon('check')+' Gekozen':'Kiezen':icon('lock')+' '+cost+' '+icon('star'))+'</span></button>';
    }).join('')+'</div>'+
    actions(button('back','Klaar','check',focus))+
    tagline(!saved?'Je keuze blijft alleen deze sessie bewaard.':
      (classic?'Verzamel sterren in het avontuur.':'Verzamel sterren in de Brainrot Tour.')+' Je houdt je sterren als je een stijl kiest.');
}

export function levelPanel(profile,page,target) {
  const w = worlds[page], pages=worldPages(page);
  const isTour=levels[page*4].tour;
  const next=target??(isTour?profile.nextTour:profile.next);
  const hero=crew[profile.options.hero];
  const cards = levels.filter(l => l.world===page).map(level => {
    const i = level.index, r=profile.records[i], open=profile.unlocked(i);
    const status = r ? preciseTime(r.time) : level.boss ? 'Eindbaas' : 'Level '+level.number;
    const stamp=isTour && r?.heroes.includes(profile.options.hero)?
      '<span class="stamp" role="img" aria-label="Gehaald met '+hero.name+'" title="Gehaald met '+hero.name+'">'+icon('check')+'</span>':'';
    return '<button class="level-card '+(open?'open':'locked')+(open && i===next?' current':'')+
      '" data-action="start" data-value="'+i+'" '+(open?'':'disabled')+'>'+
      '<span class="level-no">'+level.number+'</span><span class="level-info"><strong>'+level.title+'</strong>'+
      '<span class="status">'+(open?stars(countStars(r)):icon('lock'))+
      '<small>'+(open?status:'Vergrendeld')+'</small>'+stamp+'</span></span>'+(open?icon('right'):'')+'</button>';
  }).join('');
  return (isTour?title('Brainrot Tour',total(profile.tourStars,36)):title('Levels',total(profile.stars)))+
    '<div class="world-banner" '+banner(w)+'>'+
      '<button class="pixel-btn square" aria-label="Vorige wereld" data-action="page" data-value="-1">'+icon('right')+'</button>'+
      '<div>'+label('Wereld '+(pages.indexOf(page)+1)+' / '+pages.length)+'<h3>'+w.name+'</h3></div>'+
      '<button class="pixel-btn square" aria-label="Volgende wereld" data-action="page" data-value="1">'+icon('right')+'</button>'+
    '</div><div class="world-nav">'+pages.map(i=>
      '<button aria-label="'+worlds[i].name+'" aria-pressed="'+(page===i)+'" data-action="world" data-value="'+i+'"><i style="--accent:'+worlds[i].color+'"></i></button>'
    ).join('')+'</div><div class="levels-grid">'+cards+'</div>'+
    '<div class="tour-setup buttons">'+changeHero(profile)+
      '<span>'+(isTour?'<b>'+icon('bolt')+' '+hero.power+'</b>'+hero.detail:w.intro)+'</span></div>'+
    (!profile.unlocked(page*4)?tagline('Haal eerst level '+levels[page*4-1].number+' om deze wereld te openen.'):isTour?tagline(w.intro):'')+
    actions(button('stars','Sterrenjacht','star','',page*4),button('studio','Levelstudio','map'),button('marathon','Eindeloos','bolt'));
}

export function collectionPanel(profile,tab) {
  const badges=profile.badges();
  const tabs=['Quotes','Jekko','Badges','Records','Helden'];
  const nav = '<div class="tabs">'+tabs.map((name,i)=>
    '<button data-action="tab" data-value="'+i+'" aria-pressed="'+(i===tab)+'">'+name+'</button>').join('')+'</div>';
  let content;
  if (tab===0) {
    content = label((profile.completed+profile.tourCompleted)+' van '+levels.length+' quotes gered')+
      '<div class="scroll-list" tabindex="0">'+levels.map((l,i) => {
      const open=!!profile.records[i];
      return '<div class="article '+(open?'':'muted')+'"><b>'+l.number+'</b>'+
        (open?'<q>'+l.quote+'</q>'+stars(countStars(profile.records[i])):'<span>'+l.title+'</span>'+icon('lock'))+'</div>';
    }).join('')+'</div>'+
      '<a class="source" href="/quotes/" target="_blank" rel="noopener">Naar alle EXIT Toys-quotes ↗</a>';
  } else if (tab===1) {
    content='<div class="skins">'+skins.map((s,i) => {
      const open=profile.stars>=s.cost, selected=profile.options.hero==='jekko' && profile.options.skin===i;
      return '<button class="skin" data-action="skin" data-value="'+i+'" '+(!open?'disabled':'')+' aria-pressed="'+selected+'">'+
        '<canvas data-skin="'+i+'" aria-hidden="true"></canvas><b>'+s.name+'</b>'+
        '<span>'+(open ? selected?icon('check')+' Gekozen':'Kiezen' : icon('star')+' '+s.cost)+'</span></button>';
    }).join('')+'</div>'+tagline('Kies hier een outfit om met Jekko te spelen. Sterren uit het avontuur blijven van jou.');
  } else if(tab===4) {
    content=heroProgress(profile);
  } else if(tab===3) {
    content=recordsPanel(profile);
  } else {
    content=label(badges.filter(b=>b[2]).length+' van '+badges.length+' badges verdiend')+
      '<div class="scroll-list" tabindex="0">'+badges.map(([name,description,open])=>
      '<div class="article '+(open?'':'muted')+'">'+icon(open?'star':'lock')+
      '<div><strong>'+name+'</strong><p>'+description+'</p></div>'+(open?icon('check'):'')+'</div>').join('')+'</div>';
  }
  if(tab===0) content=actions(button('stars','Sterrenjacht','star','',0))+content;
  return title('Collectie',tab===1?total(profile.stars):total(profile.stars+profile.tourStars,108))+nav+content;
}

export function dailyPanel(profile,day,storageOK=!!profile.storage) {
  const best = profile.daily[day.date];
  const saved=profile.dayCheckpoint(day.date);
  const list=day.levels.map(i=>{
    const level=levels[i], w=worlds[level.world];
    return '<div class="day-stage" '+banner(w)+'>'+label(level.number+' · '+(level.boss?'Eindbaas':w.name))+
      '<strong>'+level.title+'</strong></div>';
  }).join('');
  return title('Dagrun')+tagline('Drie levels op rij, voor iedereen dezelfde route. Morgen een nieuwe kans op een ander parcours.')+
    '<div class="day-stages">'+list+'</div>'+
    '<p class="personal">'+(best?'Jouw beste score vandaag · '+points(best.score)+' punten<br>Snelste tijd · '+preciseTime(best.time):
      saved?'Je hebt '+saved.position+' van de 3 rondes voltooid.':'Hoeveel punten pak je vandaag?')+'</p>'+
    (saved?tagline(points(saved.score)+' punten · '+saved.gems+' parels bewaard')+
      actions(button('daily-resume','Verder met ronde '+(saved.position+1),'play',focus),button('daily-start','Vanaf het begin','reset')):
      actions(button('daily-start','Start dagrun','time',focus)))+
    tagline(storageOK?'Na elke ronde kun je later op de dag verder. Je avontuur blijft bewaard.':
      'Je browser kan de dagrun nu niet bewaren. Speel de drie rondes in één keer.');
}

export function settingsPanel(profile,storageOK,offline) {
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
    (offline?.supported?'<button class="setting" data-action="offline" aria-pressed="'+offline.enabled+'" '+(offline.busy?'disabled':'')+'>'+
      '<span><strong>Offline spelen</strong><small role="status">'+(offline.message||(offline.enabled?
        'Verwijder de download en behoud je spelstand.':'Bewaar de hele game op dit apparaat (circa 5 MB).'))+'</small></span>'+
      '<i>'+(offline.busy?'…':offline.enabled?'Aan':'Uit')+'</i></button>':'')+
    '</div>'+tagline(storageOK?'Je voortgang en instellingen staan in deze browser.':'Opslag is geblokkeerd of vol. Je voortgang blijft alleen in deze sessie bewaard.');
}

export function helpPanel(touch) {
  const rows = [
    ['Lopen','← → of A D','Linkerduim','Stick / D-pad'],
    ['Springen','Spatie, ↑ of W','Pijl omhoog','A / ×'],
    ['Dash','Shift of X','Dubbele pijl','X / □'],
    ['Kracht','C of Q','Bliksem','Y / △'],
    ['Pauze','Esc of P','Pauzeknop','Start'],
  ];
  return title('Zo speel je')+
    '<div class="help-text"><p>'+icon('quote')+'<span><b>Red de quote.</b> Volg de vonken naar rechts. Verzamel twee gouden quotedelen en vul bij de brievenbus het ontbrekende woord in.</span></p>'+
    '<p>'+icon('jump')+'<span><b>Houd vast voor hoogte.</b> Spring in de lucht nog eens. Land op vijanden of dash erdoorheen. Zo versla je ook elke eindbaas.</span></p>'+
    '<p>'+icon('heart')+'<span><b>Neem koffie voor een schild.</b> Snel na elkaar zijn vonken tot 30 punten waard. Vijftien vonken geven een hart. Bij een val ga je terug naar de vlag. Zijn je hartjes op, dan kost dat vijf seconden.</span></p>'+
    '<p>'+icon('star')+'<span><b>Drie sterren per level.</b> Eén voor de quote, één voor alle drie de blauwe parels en één voor een run zonder schade én direct het juiste antwoord.</span></p></div>'+
    '<p class="tour-info">'+icon('bolt')+' <b>Speciale krachten.</b> Gebruik ze in de Brainrot Tour, Heldenstrijd, Training, Sprint, Eindeloos en eigen levels. Je laadt op in twaalf seconden. Vonken helpen daarbij. In Collectie → Helden zie je jouw stempels. Haal met dezelfde held drie Tourlevels voor een gouden kroon en alle twaalf voor diamant.</p>'+
    '<table class="controls"><thead><tr><th></th><th>'+(touch?'Aanraken':'Toetsen')+'</th><th>Controller</th></tr></thead><tbody>'+
    rows.map(row=>'<tr><th>'+row[0]+'</th><td>'+row[touch?2:1]+'</td><td>'+row[3]+'</td></tr>').join('')+
    '</tbody></table>'+tagline('Vastgelopen? Kijk in het pauzemenu een voorbeeld of oefen de sprong naar één parel. Je eigen ronde blijft bewaard.');
}

export function pausePanel(run,day) {
  const {level,rush}=run;
  const prefix=level.custom?level.number:rush?rush.title+' · '+(rush.cleared+1)+'/'+rush.length:(day?'Dagrun '+(day.position+1)+'/3 · ':'')+'Level '+level.number;
  const gems=run.map.items.filter(i=>i.kind==='gem');
  const lessons=level.custom || rush ? '' :
    '<div class="practice-gems"><b>Oefen een sprong</b>'+gems.map((g,i)=>
      '<button data-action="lesson" data-value="'+i+'" aria-label="Oefen parel '+(i+1)+'">'+
      icon(g.taken?'check':'gem')+(i+1)+'</button>').join('')+'</div>';
  return title('Pauze')+
    '<div class="pause-banner" '+banner(worlds[level.world])+'>'+label(prefix)+
    '<h3>'+(rush?worlds[level.world].boss:level.title)+'</h3></div>'+
    (run.power?'<p class="power-note">'+icon('bolt')+' <b>'+crew[run.hero].power+'</b> '+crew[run.hero].detail+'</p>':'')+
    actions(button('resume','Verder spelen','play',focus))+
    (level.custom?actions(button('retry',level.round?'Hele reeks':'Opnieuw','reset'),
      level.round?button('share-route','Deel link','share'):button('studio','Bewerk','map')):
      actions(button('retry',rush&&!rush.practice?'Hele serie':'Opnieuw','reset'),button('demo','Voorbeeld','play')))+
    lessons+actions(button('settings','Instellingen','gear'),button('help','Uitleg','help'))+
    (rush?actions(button('rush','Bazenstrijd','bolt'),home()):
      run.hunting?actions(button('stars','Sterrenjacht','star','',level.index),home()):actions(home()));
}

export function quizPanel(level,answers,rush) {
  const quiz = level.a+level.b+'<span class="blank">…</span>'+level.tail;
  const heading=level.custom?level.number+' · '+level.title:rush?rush.title+' · '+worlds[level.world].boss:'Level '+level.number+' · '+level.title;
  const hint=rush||level.round?'Meteen goed? Dan krijg je een hartje terug als je er een mist.':'Kies het ontbrekende stukje uit de originele quote.';
  return label(heading)+'<h2 id="dialog-title">Maak de quote af</h2>'+
    '<blockquote>'+quiz+'</blockquote><div class="answers">'+answers.map((answer,i)=>
      '<button class="pixel-btn" data-action="answer" data-value="'+i+'"><kbd>'+(i+1)+'</kbd><span>'+answer+'</span></button>'
    ).join('')+'</div><p id="feedback" aria-live="polite">'+hint+'</p>';
}

export function fightPanel(run,rush,result,profile) {
  const extra=run.wrong ? 'Deze keer geen herstel.' : run.hearts<rush.hearts ? 'Eén hartje terug!' : 'Meteen goed! Alle hartjes vol.';
  return '<div class="reward" role="img" aria-label="'+rush.hearts+' hartjes">'+icon('heart').repeat(rush.hearts)+'</div>'+
    label(rush.title+' · '+rush.cleared+' / '+rush.length)+
    '<h2 id="dialog-title">'+worlds[run.level.world].boss+' verslagen!</h2>'+
    '<blockquote>“'+run.level.quote+'”</blockquote>'+
    '<div class="stats"><span>'+icon('time')+preciseTime(rush.time)+'</span><span>'+points(rush.score)+' pt</span></div>'+
    '<p class="earned">'+extra+(result.saved?'':' Alleen deze sessie bewaard.')+'</p>'+
    actions(button('next',rush.done?'Eindscore':'Volgende baas','play',focus))+
    (rush.powered&&!rush.done?actions(changeHero(profile),home()):actions(home()));
}

export function rushEndPanel(rush,record) {
  const won=rush.done;
  const text=won?(rush.powered?'Alle negen verslagen!':'Alle zes verslagen!'):'Hartjes op!';
  const tip=won ? rush.correct+' van de '+rush.length+' quotes in één keer goed.' :
    worlds[rush.level.world].boss+' was je te snel af. Gebruik een dash om door aanvallen heen te komen.';
  return '<div class="pause-banner'+(won?' ending':'')+'" '+banner(worlds[(rush.level??rush.rounds.at(-1)).world])+'>'+
    label(rush.title+' · '+rush.cleared+' / '+rush.length)+'<h2 id="dialog-title">'+text+'</h2></div>'+
    '<p class="final-score">'+points(rush.score)+' punten</p>'+tagline(tip)+
    (record?'<p class="personal">Beste serie · '+record.cleared+'/'+rush.length+' · '+points(record.score)+' pt · '+preciseTime(record.time)+'</p>':'')+
    actions(button('fight','Nog een keer','reset',focus,rush.kind))+
    actions(button('rush','Bazenstrijd','bolt'),home());
}

function stats(time,score,gems,max=3) {
  return '<div class="stats"><span>'+icon('time')+preciseTime(time)+'</span><span>'+icon('gem')+gems+'/'+max+
    '</span><span>'+points(score)+' pt</span></div>';
}

export function wonPanel(run,result,day,profile) {
  const {level}=run;
  const last = isFinale(level);
  const next = day ? day.position===2 ? 'Eindscore' : 'Volgende ronde' : last ? 'Naar de finale' : 'Volgend level';
  const hints=[];
  if(run.gems<3 && (day || !profile.records[level.index]?.gems)) hints.push('Pak alle drie de parels');
  if((run.wrong || run.misses) && (day || !profile.records[level.index]?.clean)) hints.push('Speel zonder schade en kies meteen goed');
  const extra = (!result.saved ? 'Opslag niet beschikbaar. ' : '')+
    (result.styles?'Zeven nieuwe kleurstijlen vrijgespeeld! ':'')+
    (result.crown ? (result.crown==='diamond'?'Diamanten kroon':'Kroon')+' verdiend voor '+crew[run.hero].name+'!' : result.unlock ? 'Nieuwe outfit · '+result.unlock : result.badge ? 'Badge verdiend · '+result.badge :
      result.high ? 'Nieuw puntenrecord!' : run.stars===3 ? 'Foutloos én alle parels!' : hints.length ? hints[0]+' voor een extra ster.' : 'Alle sterren binnen!');
  if(run.hunting) {
    const r=profile.records[level.index], target=nextStar(profile,level,true);
    const gained=result.gained ? '+'+result.gained+(result.gained===1?' ster':' sterren') : 'Geen nieuwe ster';
    return '<div class="reward">'+stars(countStars(r))+'</div>'+label('Sterrenjacht · '+level.number)+
      '<h2 id="dialog-title">'+(target?gained:'Alle sterren binnen!')+'</h2>'+
      '<blockquote>“'+level.quote+'”</blockquote>'+stats(run.time,run.score,run.gems)+
      '<p class="earned">'+remaining(r)+' · '+(level.tour?profile.tourStars+'/36':profile.stars+'/72')+'</p>'+
      tagline(extra)+
      (target && target!==level ? actions(button('star-start','Verder met '+target.number,'play',focus,target.index)):'')+
      actions(button('retry','Opnieuw','reset',target===level?focus:''),button('stars','Sterrenjacht','star','',level.index))+
      actions(home(),copy());
  }
  return '<div class="reward">'+stars(run.stars)+'</div>'+label((day?'Dagrun '+(day.position+1)+'/3 · ':'')+'Level '+level.number)+
    '<h2 id="dialog-title">'+(level.boss?'Baas verslagen!':'Quote gered!')+'</h2>'+
    '<blockquote>“'+level.quote+'”</blockquote>'+stats(run.time,run.score,run.gems)+
    '<p class="earned">'+extra+'</p>'+
    (level.tour && !last?actions(changeHero(profile),button('next','Volgende','play',focus)):actions(button('next',next,'play',focus)))+
    actions(button('retry','Opnieuw','reset'),day?home():button('levels',level.tour?'Tour':'Levels','map'))+
    (day?'':actions(home(),copy()));
}

export function victoryPanel(profile,day,level) {
  const time=day ? day.time : profile.totalFor(level,'time');
  const score=day ? day.score : profile.totalFor(level,'score');
  if(level.tour) {
    return '<div class="ending" '+banner(worlds[level.world])+'>'+label('Brainrot Tour voltooid')+
      '<h2 id="dialog-title">Koning Glitch is verslagen!</h2></div>'+
      '<p class="final-score">'+points(score)+' punten</p>'+
      tagline('Alle 12 quotes terug! Je hebt '+profile.tourStars+' van de 36 Toursterren en '+
        heroes.filter(id=>profile.crowned(id)).length+' van de 8 kronen.')+
      actions(button('tour','Terug naar de Tour','map',focus))+actions(home(),copy());
  }
  return '<div class="ending" '+banner(worlds[5])+'>'+label(day?'Dagrun voltooid':'Houston... We\'ve got a go')+
    '<h2 id="dialog-title">'+(day?'Drie op een rij!':'De DNSSEC doet het!')+'</h2></div>'+
    '<p class="final-score">'+points(score)+' punten</p>'+
    tagline(day ? 'Drie quotes gered in '+preciseTime(time)+' · '+day.gems+'/9 parels.' :
      'Je hebt alle 24 quotes bezorgd. Je hebt '+profile.stars+' van de 72 sterren. De score telt je beste resultaten per level op.')+
    actions(button(day?'daily':'collection',day?'Nieuwe poging':'Mijn collectie',day?'reset':'book',focus))+
    actions(home(),copy())+(day?'<a class="source" href="/games/">Naar alle games</a>':'');
}

export function arenaPanel(profile,touch) {
  const card=(action,world,name,description,hint)=>
    '<button data-action="'+action+'" '+banner(worlds[world])+'>'+
    '<span class="preview"><canvas width="114" height="74" data-preview="'+action+'" aria-hidden="true"></canvas></span>'+
    '<b>'+name+icon('right')+'</b><span>'+description+'</span><small>'+hint+'</small></button>';
  return title('Arena')+actions(changeHero(profile),changeHero(profile,true))+'<div class="match-options">'+
    card('solo',2,'Solo','Spring tegen het juiste woord. Drie hartjes, steeds sneller.',
      profile.soloBest?'Record · '+points(profile.soloBest)+' punten':touch?'Lopen en springen':'← → en spatie of A D en W')+
    card('duel',3,'Kantoorduel','Raak als eerste het juiste woord. Tot 5 punten of 12 rondes.',
      touch?'Speler 1 links · Speler 2 rechts':'1P · A D W &nbsp; / &nbsp; 2P · ← → ↑')+
    card('hunt',7,'Pareljacht','Vang parels en ontwijk bommen. Solo, samen of in een duel.',
      '60 seconden · 3 speelvelden')+
    card('rush',5,'Bazenstrijd','Klop zes of negen bazen. Oefen ook tegen één baas.',
      'Klassiek · Heldenstrijd · Training')+
    card('race',6,'Sprint','Race tegen elkaar of de computer. Deel je rit met vrienden.',
      '27 banen · 3 snelheden · 1 of 2 spelers')+
    card('cup',8,'Arcadecup','Speel de quote-arena, Pareljacht en Sprint in één toernooi.',
      '3 bekers · Solo of duel')+
    '</div><button class="post-link" data-action="post">'+icon('letter')+
    '<span><b>Postkamer</b><small>Zoek de twee helften van elke quote. Solo of om de beurt op één scherm.</small></span>'+icon('right')+'</button>'+
    tagline('48 EXIT Toys-quotes. Je scores staan los van je avontuur.');
}

export function matchPausePanel(match) {
  if(match.hunt) return title('Pauze')+label('Pareljacht · '+huntModes[match.hunt])+
    tagline('Vang parels en gouden quotes. Koffie beschermt tegen een bom.')+
    actions(button('ring-resume','Verder spelen','play',focus))+
    actions(button('ring-retry','Opnieuw','reset'),button('hunt','Pareljacht','gem'))+actions(home());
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

export function huntPanel(profile,stage,touch) {
  const w=worlds[huntWorlds[stage]];
  const mode=(id,hint)=>{
    const best=profile.huntBest[id]?.[stage];
    return '<button class="setting" data-action="hunt-start" data-value="'+id+'">'+
      '<span><strong>'+huntModes[id]+'</strong><small>'+hint+'</small></span>'+
      (best?'<b>'+points(best)+' pt</b>':'')+icon('play')+'</button>';
  };
  return title('Pareljacht')+
    '<div class="world-banner" '+banner(w)+'>'+
      '<button class="pixel-btn square" aria-label="Vorig speelveld" data-action="hunt-stage" data-value="-1">'+icon('right')+'</button>'+
      '<div>'+label('Veld '+(stage+1)+' / 3')+'<h3>'+w.name+'</h3></div>'+
      '<button class="pixel-btn square" aria-label="Volgend speelveld" data-action="hunt-stage" data-value="1">'+icon('right')+'</button>'+
    '</div>'+
    actions(changeHero(profile),changeHero(profile,true))+
    '<div class="hunt-rules">'+icon('gem')+' 100 pt '+icon('quote')+' 300 pt <b>Bom −100 pt</b></div>'+
    '<div class="settings">'+mode('solo','Verbeter in 60 seconden je record.')+
    mode('team','Deel samen één combo en één score.')+mode('versus','Wie pakt de meeste punten?')+'</div>'+
    tagline('Spring twee keer voor extra hoogte. Pak binnen 3 seconden de volgende parel voor een combo. Koffie geeft een schild.')+
    tagline(touch?'Speler 1 links · Speler 2 rechts':'1P · A D W &nbsp; / &nbsp; 2P · ← → ↑');
}

export function huntEndPanel(match,result,options) {
  const [a,b]=match.scores;
  const versus=match.hunt==='versus';
  const winner=a===b?'Gelijkspel!':(a>b?'1P · ':'2P · ')+crew[a>b?options.hero:options.partner].short+' wint!';
  return label('Pareljacht · '+huntModes[match.hunt])+
    '<h2 id="dialog-title">'+(versus?winner:result.high?'Nieuw record!':'Tijd om!')+'</h2>'+
    '<div class="final-score"'+(versus || result.high?' data-celebrate':'')+'>'+
    (versus?points(a)+' – '+points(b):points(match.total)+' punten')+'</div>'+
    (match.hunt==='team'?tagline('1P · '+points(a)+' pt &nbsp; / &nbsp; 2P · '+points(b)+' pt'):'')+
    tagline('Beste combo · '+match.bestCombo+'× &nbsp; / &nbsp; Bommen geraakt · '+match.hits)+
    (result.saved===false?tagline('Alleen deze sessie bewaard.'):'')+
    actions(button('ring-retry','Nog een keer','reset',focus))+
    actions(button('hunt','Pareljacht','gem'),button('arena','Arena','bolt'))+actions(home());
}

export function battlePanel(profile) {
  const challenge=(kind,name,count,record,details)=>
    '<button data-action="fight" data-value="'+kind+'" class="battle-card'+(kind==='heroes'?' default':'')+'">'+
      '<b>'+icon('play')+' '+name+'</b><span>'+details+'</span>'+
      '<small>'+(record?'Record · '+record.cleared+'/'+count+' · '+points(record.score)+' pt':'3 hartjes · '+count+' bazen')+'</small></button>';
  return title('Bazenstrijd')+
    actions(changeHero(profile))+
    '<div class="battles">'+
      challenge('classic','Klassiek',6,profile.rushBest,'Spring en dash langs alle zes de bazen van het avontuur.')+
      challenge('heroes','Heldenstrijd',9,profile.heroesBest,'Gebruik je kracht tegen alle negen bazen. Wissel van held na elk gevecht.')+
    '</div>'+tagline('Een quote meteen goed? Dan krijg je een verloren hartje terug.')+
    '<h3>Training</h3>'+label('Kies een baas om te oefenen')+
    '<div class="practice-list">'+worlds.map((w,i)=>
      '<button data-action="practice" data-value="'+i+'" '+banner(w)+'>'+
      '<canvas aria-hidden="true" width="114" height="84" data-preview="rush" data-world="'+i+'"></canvas>'+
      '<b>'+w.boss+'</b></button>').join('')+'</div>';
}

export function practiceEnd(run) {
  const w=worlds[run.level.world], won=run.hearts>0;
  const feedback=won ? (run.misses?'Gewonnen in '+preciseTime(run.time)+'!':'Zonder schade in '+preciseTime(run.time)+'!') :
    'Nog '+run.boss.hp+' van de '+run.boss.max+' treffers te gaan. Bekijk het voorbeeld via Pauze.';
  return '<div class="pause-banner'+(won?' ending':'')+'" '+banner(w)+'>'+
      label('Training · '+w.boss)+'<h2 id="dialog-title">'+(won?'Baas verslagen!':'Hartjes op!')+'</h2></div>'+
    tagline(feedback)+
    actions(button('practice','Nog eens','reset',focus,run.level.world),
      button('practice','Volgende','right','',(run.level.world+1)%worlds.length))+
    actions(button('rush','Kies een baas','bolt'),home());
}

function heroProgress(profile) {
  const tracks=worldPages(tour[0].world);
  const completed=heroes.reduce((n,id)=>n+profile.heroWins(id),0);
  return label('Brainrot Tour · '+completed+'/'+(heroes.length*tour.length)+' stempels')+
    '<div class="hero-log">'+heroes.map(id=>{
      const n=profile.heroWins(id);
      const next=profile.nextForHero(id);
      const todo=n<tour.length?'Naar '+next.number:'Opnieuw';
      const doneLevels=tour.filter(l=>profile.records[l.index]?.heroes.includes(id)).map(l=>l.number);
      const note=doneLevels.length?' Gehaald · '+doneLevels.join(', ')+'.':'';
      const stamps=tour.map(level=>{
        const done=profile.records[level.index]?.heroes.includes(id);
        const title=level.number+' '+level.title+(done?' · Gehaald':'');
        return '<i class="'+(done?'done':'')+'" title="'+title+'" style="--world:'+worlds[level.world].color+'">'+
          (done?icon('check'):level.index%4+1)+'</i>';
      }).join('');
      return '<button data-action="hero-tour" data-value="'+id+'" style="--hero:'+crew[id].color+'" '+
        'aria-label="'+crew[id].name+' · '+n+' van 12 levels. '+todo+'.'+note+'">'+
        mini(id)+'<span><b>'+crew[id].short+crownIcon(profile,id)+'</b><small>'+n+'/12 · '+todo+'</small></span>'+
        '<span class="stamps" aria-hidden="true">'+stamps+'</span></button>';
    }).join('')+'</div>'+
    '<div class="stamp-guide">'+tracks.map(i=>'<span style="--world:'+worlds[i].color+'">'+worlds[i].name+'</span>').join('')+'</div>'+
    tagline('Kies een held om verder te spelen. Elk nieuw Tourlevel levert een stempel op. Verdien goud bij drie en diamant bij twaalf.');
}

function recordsPanel(profile) {
  function row(name,value) {
    return '<div class="record-row"><span>'+name+'</span><strong>'+value+'</strong></div>';
  }
  const score=n=>n?points(n)+' pt':'–';
  const series=(s,n)=>s?s.cleared+'/'+n+' · '+score(s.score):'–';
  const runs=Object.keys(profile.raceBest);
  const recent=Object.keys(profile.daily).sort().reverse().slice(0,7);
  const best=profile.marathon;
  return '<div class="scroll-list records" tabindex="0">'+
    row('Avontuur',profile.completed+'/24 · '+total(profile.stars))+
    row('Brainrot Tour',profile.tourCompleted+'/12 · '+total(profile.tourStars,36))+
    row('Kronen',heroes.filter(id=>profile.crowned(id)).length+'/8')+
    row('Quote-arena · Solo',score(profile.soloBest))+
    row('Bazenstrijd',series(profile.rushBest,6))+
    row('Heldenstrijd',series(profile.heroesBest,9))+
    row('Eindeloos',best?best.cleared+'× · '+score(best.score):'–')+
    label('Pareljacht · Solo / Samen')+
    huntWorlds.map((w,i)=>row(worlds[w].name,score(profile.huntBest.solo[i])+' / '+score(profile.huntBest.team[i]))).join('')+
    label('Sprint · '+runs.length+'/27 banen')+
    runs.map(i=>row(levels[i].number+' · '+crew[profile.raceBest[i].hero].short,preciseTime(profile.raceBest[i].time))).join('')+
    (recent.length?label('Laatste dagruns')+recent.map(d=>row(d.split('-').reverse().join('-'),
      score(profile.daily[d].score)+' · '+preciseTime(profile.daily[d].time))).join(''):'')+
    '</div>'+actions(button('download','Bewaar bestand','share'),button('import','Laad bestand','book'))+
    '<input hidden type="file" id="progress-file" accept=".json,application/json">'+
    tagline('Neem je voortgang mee naar een ander apparaat. Je bestand blijft lokaal.');
}

export function previewPanel(before,after) {
  const values=p=>[p.completed+p.tourCompleted,p.stars+p.tourStars,p.badges().filter(b=>b[2]).length,
    heroes.filter(id=>p.crowned(id)).length,Object.keys(p.raceBest).length];
  const a=values(before),b=values(after);
  return title('Voortgang laden')+
    '<table class="controls"><thead><tr><th></th><th>Nu</th><th>Na laden</th></tr></thead><tbody>'+
    ['Quotes','Sterren','Badges','Kronen','Racetijden'].map((name,i)=>
      '<tr><th>'+name+'</th><td>'+a[i]+'</td><td>'+b[i]+'</td></tr>').join('')+'</tbody></table>'+
    tagline('Je beste tijden, scores en vrijgespeelde stijlen blijven behouden. De snelste ronde bepaalt je spook. Je instellingen en eigen level blijven zoals ze zijn.')+
    actions(button('back','Annuleer','back','default'),button('merge','Voeg samen','check','primary'));
}

export function starPanel(profile,level) {
  const part=chapter(level);
  const target=nextStar(profile,level);
  const name=level.tour?'Brainrot Tour':'Avontuur';
  const lines=worldPages(level.world).map(world=>{
    const w=worlds[world];
    const cells=part.filter(l=>l.world===world).map(l=>{
      const r=profile.records[l.index], open=profile.unlocked(l.index);
      const status=open?remaining(r):'Vergrendeld';
      const goals=[!!r,r?.gems,r?.clean];
      const marks=['quote','gem','heart'].map((id,i)=>
        '<i class="'+(goals[i]?'done':'')+'">'+icon(id)+'</i>').join('');
      return '<button data-action="star-start" data-value="'+l.index+'" '+(open?'':'disabled')+
        ' aria-label="'+l.number+' · '+l.title+' · '+status+'" title="'+l.title+' · '+status+'">'+
        '<b>'+l.number+'</b><span>'+(open?marks:icon('lock'))+'</span></button>';
    }).join('');
    return '<div class="star-world" '+banner(w)+'><strong>'+w.name+'</strong>'+cells+'</div>';
  }).join('');
  return title('Sterrenjacht',level.tour?total(profile.tourStars,36):total(profile.stars))+
    '<div class="tabs">'+['Avontuur','Brainrot Tour'].map((title,i)=>
      '<button data-action="stars" data-value="'+(i?tour[0].index:0)+'" aria-pressed="'+(title===name)+'">'+title+'</button>').join('')+'</div>'+
    '<div class="star-key">'+icon('quote')+' Quote '+icon('gem')+' 3 parels '+icon('heart')+' Foutloos</div>'+
    '<div class="star-map">'+lines+'</div>'+
    (target?actions(button('star-start',target.number+' · '+remaining(profile.records[target.index]),'play',focus,target.index)):
      tagline('Elke ster in '+name+' is van jou!'))+
    tagline('Grijs betekent dat die ster nog ontbreekt. Speel voor drie parels of haal het level zonder schade en kies direct het juiste antwoord. De sterren tellen over meerdere pogingen.')+
    actions(button('levels','Levels','map'),home());
}

export function lessonPanel(run,paused,demo) {
  const n=run.lesson.index;
  const taken=run.lesson.target.taken;
  const headline=paused?'Even pauze':demo?'Nu jij!':taken?'Parel gepakt!':'Nog een sprong?';
  const note=paused?'De oefening staat stil.':demo?'Probeer dezelfde sprong vanaf hetzelfde platform.':
    taken?'Gelukt in '+preciseTime(run.t-run.lesson.start)+'. Probeer het nu in je eigen ronde.':
    run.misses?'Je raakte een gevaar of viel. Je kunt onbeperkt opnieuw beginnen.':'Je bent net voorbij de parel. Spring nog eens in de lucht.';
  return label('Oefensprong · Parel '+(n+1)+' van 3')+
    '<h2 id="dialog-title">'+headline+'</h2>'+tagline(note)+
    (paused?actions(button('resume','Verder oefenen','play',focus)):'')+
    actions(button('lesson',demo?'Zelf proberen':'Opnieuw','reset',paused?'':focus,n),button('lesson-demo','Kijk mee','play','',n))+
    (taken && !demo && n<2 ? actions(button('lesson','Volgende parel','gem','',n+1)):'')+
    actions(button('lesson-exit','Terug naar mijn ronde','back'))+
    tagline('Je tijd, hartjes en sterren veranderen alleen in je eigen ronde.');
}
