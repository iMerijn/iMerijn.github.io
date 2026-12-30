import { adventure, worldPages, isFinale, levels, skins, worlds, preciseTime } from './data.js';
import { STEP } from './motion.js';
import { Run } from './run.js';
import { playback } from './guides.js';
import { gemLesson, lessonDone, remaining } from './lessons.js';
import { Hunt, huntWorlds, huntModes } from './hunt.js';
import { Race, tracks, readRace } from './race.js';
import { RaceView, racePanel, racePause, raceEnd } from './race-view.js';
import { PostOffice } from './post-view.js';
import { Match } from './match.js';
import { Cup, circuits, cupSetup, cupBoard, cupPause } from './cup.js';
import { Editor, invitePanel, marathonPanel, remixResult } from './studio.js';
import { challenge, encode, Marathon, remixLevel } from './remix.js';
import { Rush } from './rush.js';
import { Ring, preview } from './ring.js';
import { View } from './view.js';
import { Hud } from './hud.js';
import { OfflineGame } from './offline.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { exportProgress, previewProgress, applyProgress, maxBackupBytes } from './progress.js';
import { Profile, dayKey, dailyLevels } from './storage.js';
import { icon, supplyIcons } from './icons.js';
import { crew, heroes, validHero, styleOf } from './crew.js';
import { portrait, showcase } from './cat.js';
import { celebrate } from './celebration.js';
import * as panels from './panels.js';

const $ = id => document.getElementById(id);
if (document.referrer.startsWith(location.origin+'/games/')) {
  const back=document.querySelector('#home .back');
  back.href='/games/';
  back.querySelector('span').textContent='Alle games';
}

const home=$('home'), stage=$('stage'), panel=$('panel'), screen=$('screen');
let storage;
try { storage=window.localStorage; } catch { /* Alleen de huidige sessie. */ }
const profile = new Profile(storage,matchMedia('(prefers-reduced-motion: reduce)').matches);
const post=new PostOffice(storage,show,copyText);
const options = profile.options;
const sound = new Sound(options);
let mode='home', previous='home', page=0, day=null, currentDay=null;
let run, pausedRun, demoInput, choices, result, transition=0;
let stored=!!storage, activeFrame=0, lastTime=0, elapsed=0, sceneTime=0;
let toastTimer, pendingProgress;
const offline=new OfflineGame(()=>{
  if(mode==='settings') show('settings',panels.settingsPanel(profile,stored,offline),'[data-action="offline"]:enabled');
});
const input = new Input(command,()=>mode);
const hud = new Hud(input);
const view = new View(screen,$('backdrop'));
const ring = new Ring();
let match, rush, huntStage=0, cup=null, circuit=0;
let race, raceView, rival=null, trackIndex=0, pace=0;
let editor=new Editor(profile), series=null;
let slot='hero', crewOrigin='home';
const inRace = () => mode==='racing'||mode==='rivals';
const inMatch = () => mode==='solo'||mode==='duel';
const active = () => mode==='playing'||mode==='demo';

function setup() {
  supplyIcons();
  // Haal alleen de eerstvolgende achtergrond op als de speler werkelijk
  // naar de startknop gaat. De arena en dagrun hebben een eigen route.
  const play=home.querySelector('[data-action="play"]');
  const prepare=()=>{
    if(!stage.hidden || navigator.connection?.saveData) return;
    view.prepare(worlds[levels[profile.next].world]);
  };
  for(const event of ['pointerenter','focus','pointerdown']) play.addEventListener(event,prepare);
  for(let i=0;i<34;i++) {
    const s = document.createElement('b');
    s.style.cssText='left:'+(i*109.3%99)+'%;top:'+(i*23.4%71)+'%;--size:'+(2+i%4)+'px;--speed:'+(2+i%5)+'s;--delay:-'+(i*.47)+'s';
    $('twinkles').append(s);
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    command(button.dataset.action,button.dataset.value);
  });
  document.addEventListener('fullscreenchange',syncFull);
  document.addEventListener('webkitfullscreenchange',syncFull);
  panel.addEventListener('change',e=>{
    if(e.target.id==='progress-file') readProgressFile(e.target);
  });
  panel.addEventListener('cancel',e=>{ e.preventDefault(); back(); });
  panel.addEventListener('click',e=>{
    if (e.target!==panel) return;
    const rect=panel.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) back();
  });
  window.addEventListener('resize',resize);
  window.visualViewport?.addEventListener('resize',resize);
  window.addEventListener('gamepadconnected',wake);
  window.addEventListener('hashchange',()=>{
    if(!stage.hidden || !ring.el.hidden || !$('racetrack').hidden) {
      toast('Je ronde loopt nog. Open de link na afloop opnieuw.');
      return;
    }
    mainMenu();
    openChallenge();
  });
  syncFull();
  syncOptions();
  mainMenu();
  openChallenge();
  offline.check();
  wake();
}

function syncOptions() {
  document.body.classList.toggle('reduced',options.reduced);
  document.querySelectorAll('[data-action="sound"]').forEach(el=>{
    el.setAttribute('aria-label',options.sound?'Geluid uit':'Geluid aan');
    el.innerHTML=icon(options.sound?'sound':'mute');
  });
  sound.volume();
}

function syncFull() {
  const b=document.querySelector('[data-action="full"]');
  b.hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
  const on=!!(document.fullscreenElement||document.webkitFullscreenElement);
  b.innerHTML=icon(on?'small':'full');
  b.setAttribute('aria-label',on?'Volledig scherm verlaten':'Volledig scherm');
}

async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.webkitFullscreenElement) document.webkitExitFullscreen();
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
    else if (document.webkitFullscreenEnabled) document.documentElement.webkitRequestFullscreen();
    else toast('Je browser ondersteunt geen volledig scherm.');
  } catch { toast('Volledig scherm is niet beschikbaar.'); }
}

function toast(msg) {
  clearTimeout(toastTimer);
  const el=$('toast');
  el.textContent=msg;
  el.hidden=false;
  toastTimer=setTimeout(()=>{el.hidden=true;},2400);
}

function save() { stored=profile.save(); }

function resize() {
  if(race && !raceView.el.hidden) raceView.resize();
  if(stage.hidden || !run) return;
  view.resize();
  view.draw(0,sceneTime);
}

function hidePanel() {
  if(panel.open) panel.close();
  panel.replaceChildren();
}

function drawPortraits(root) {
  for(const canvas of root.querySelectorAll('canvas[data-hero]')) {
    const id=canvas.dataset.hero;
    const style=canvas.hasAttribute('data-look')?Number(canvas.dataset.look):styleOf(options,id,canvas.hasAttribute('data-second'));
    portrait(canvas,id,style);
  }
}

function showCrew(focus) {
  show('crew',panels.crewPanel(profile,slot,stored,crewOrigin==='home'),focus);
  showcase($('featured'),options,slot==='partner');
}

function show(name,content,selector) {
  input.reset();
  mode=name;
  panel.dataset.mode=mode;
  panel.innerHTML=content;
  drawPortraits(panel);
  for(const canvas of panel.querySelectorAll('[data-skin]')) portrait(canvas,'jekko',Number(canvas.dataset.skin));
  for(const canvas of panel.querySelectorAll('[data-preview]')) preview(canvas,options);
  if(!panel.open) panel.showModal();
  if(!options.reduced) {
    const target=panel.querySelector('.ending,.reward,[data-celebrate]');
    if(target) celebrate(target,target.classList.contains('ending'));
  }
  const focus=selector ? panel.querySelector(selector) : panel.querySelector('.default,.current');
  (focus || panel.querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
  if (!selector) panel.scrollTop=0;
}

function syncPoster() {
  const poster=$('crew-poster');
  const img=poster.querySelector('img');
  const {hero}=options;
  if(poster.dataset.hero===hero) return;
  poster.dataset.hero=hero;
  poster.hidden=true;
  if(hero==='jekko') return;
  const path='./art/hero-'+hero+'.webp';
  img.onload=()=>{
    if(options.hero===hero && img.getAttribute('src')===path) poster.hidden=false;
  };
  img.src=path;
  poster.style.setProperty('--scene','url(./art/'+crew[hero].scene+'.webp)');
}

function mainMenu() {
  pendingProgress=null;
  hidePanel();
  mode='home';
  input.reset();
  run=pausedRun=day=match=rush=series=race=cup=null;
  $('racetrack').hidden=true;
  ring.el.hidden=true;
  sound.stop();
  stage.hidden=true;
  home.hidden=false;
  syncPoster();
  drawPortraits(home);
  portrait($('current-hero'),options.hero,styleOf(options,options.hero));
  $('hero-name').textContent=crew[options.hero].name;
  $('play-label').textContent=profile.completed && profile.completed<adventure.length ? 'Verder' : 'Spelen';
  $('twinkles').style.display=options.reduced?'none':'';
}

function showLevels(index,target) {
  mainMenu();
  page=Math.floor(index/4);
  show('levels',panels.levelPanel(profile,page,target));
}

function showCollection(tab,focus) {
  show('collection',panels.collectionPanel(profile,tab),focus);
}

function progressMessage(message) {
  const hint=panel.querySelector('.tagline');
  hint.setAttribute('role','status');
  hint.textContent=message;
}

function downloadProgress() {
  const file=new Blob([exportProgress(profile)],{type:'application/json'});
  const url=URL.createObjectURL(file);
  const a=document.createElement('a');
  a.href=url;
  a.download='Quote-Rush-'+dayKey()+'.json';
  panel.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

async function readProgressFile(field) {
  const file=field.files?.[0];
  if(!file) return;
  field.value='';
  let preview=null;
  try {
    if(file.size<=maxBackupBytes) preview=previewProgress(profile,await file.text());
  } catch { /* Toon dezelfde melding bij een onleesbaar bestand. */ }
  if(!field.isConnected) return;
  if(!preview) return progressMessage('Ongeldig bestand. Kies een Quote Rush-bestand van maximaal 2 MB.');
  pendingProgress=preview;
  show('preview',panels.previewPanel(profile,preview.next));
}

function showDaily() {
  const date=dayKey();
  currentDay={date,levels:dailyLevels(date)};
  show('daily',panels.dailyPanel(profile,currentDay,stored));
}

function openChallenge() {
  if(location.hash==='#dagrun') return showDaily();
  if(location.hash==='#sterren') return command('stars',0);
  if(location.hash==='#levels') return showLevels(profile.next);
  if(location.hash==='#postkamer') return post.menu();
  if(location.hash==='#pareljacht') return showHunt();
  if(location.hash==='#bazen') return showBattles();
  if(location.hash==='#studio') return showEditor();
  if(location.hash==='#race') return showRace();
  if(location.hash.startsWith('#race=')) return openRace(location.hash.slice(6));
  if(location.hash==='#cup') return showCup();
  if(location.hash==='#arena') return command('arena');
  if(location.hash==='#tour') return showLevels(profile.nextTour);
  if(location.hash==='#personages') {
    crewOrigin='home';
    slot='hero';
    return showCrew();
  }
  const invite=challenge(location.hash);
  if(invite?.plan) {
    editor=new Editor(profile,invite.plan);
    show('invite',invitePanel(profile,editor.plan));
  } else if(invite?.seed) showSeries(new Marathon(invite.seed));
  else if(/^#(baan|reeks)=/.test(location.hash)) toast('Deze link is ongeldig. Kies een nieuw level.');
}

function showEditor(focus,message) {
  if(mode!=='studio') mainMenu();
  show('studio',editor.panel(profile,message),focus);
  editor.draw(panel);
}

function showSeries(next=new Marathon()) {
  mainMenu();
  series=next;
  show('marathon',marathonPanel(profile,series));
}

function showRace(focus) {
  mainMenu();
  show('race-setup',racePanel(profile,tracks[trackIndex],pace,rival,input.touch),focus);
}

function openRace(code) {
  rival=readRace(code);
  if(rival) trackIndex=tracks.indexOf(rival.track);
  showRace();
  if(!rival) toast('Deze race is ongeldig of verouderd. Kies een nieuwe baan.');
}

function startRace(duo) {
  raceView??=new RaceView();
  race=new Race(cup?.track??tracks[trackIndex],[options.hero,options.partner],{
    duo,pace:cup?.index??pace,rival:cup?null:rival,emit:(i,type,x,y,value)=>{
      raceView.lanes[i].view.event(type,x,y,value);
      if(!i || duo && type!=='spark') sound.play(type,value);
    },
  });
  home.hidden=true;
  raceView.load(race,profile);
  resumeRace(true);
}

function resumeRace(fresh=false) {
  hidePanel();
  mode=race.duo?'rivals':'racing';
  input.reset();
  elapsed=0;
  sound.track(race.track.world,false,fresh);
  wake();
}

function tickRace(dt) {
  elapsed+=dt*(options.slow?.75:1);
  while(elapsed>=STEP && !race.finished) {
    race.step(input.sample(),input.sampleSecond());
    elapsed-=STEP;
  }
  raceView.draw(dt);
  sound.tick();
  if(race.finished) {
    sound.stop();
    if(cup) return finishHeat(race);
    result=profile.finishRace(race);
    if(result.high) stored=result.saved;
    sound.play(result.record?'win':'wrong');
    show('race-end',raceEnd(race,result));
  }
}

function showCup(focus) {
  mainMenu();
  show('cup',cupSetup(profile,circuit),focus);
}

function showScoreboard(saved=true) {
  ring.el.hidden=$('racetrack').hidden=true;
  home.hidden=false;
  show('cup-board',cupBoard(cup,input.touch,saved));
}

function finishHeat(game) {
  cup.finish(game);
  let saved=true;
  if(cup.done && !cup.duo && cup.scores[0]>profile.cupBest[circuit]) {
    profile.cupBest[circuit]=cup.scores[0];
    saved=profile.save();
    stored=saved;
  }
  sound.play(cup.done?'final':'win');
  showScoreboard(saved);
}

function showHunt(focus) {
  mainMenu();
  show('hunt',panels.huntPanel(profile,huntStage,input.touch),focus);
}

function startMatch(duo,hunt) {
  const emit=e=>sound.play(e);
  match=hunt?new Hunt(hunt,cup?.index??huntStage,emit):new Match(duo,emit,Math.random,cup?6:Infinity);
  home.hidden=true;
  ring.el.hidden=false;
  const goal=cup && !duo ? (hunt?cup.circuit.loot:cup.circuit.answers) : null;
  ring.load(match,options,goal);
  sound.play('start');
  resumeMatch(true);
}

function resumeMatch(fresh=false) {
  hidePanel();
  mode=match.duo?'duel':'solo';
  elapsed=0;
  input.reset();
  sound.track(match.world ?? (match.duo?3:2),false,fresh);
  wake();
}

function tickMatch(dt) {
  elapsed+=dt*(options.slow ? .75:1);
  while (elapsed>=STEP && !match.finished) {
    match.step(input.sample(),input.sampleSecond());
    elapsed-=STEP;
  }
  ring.draw();
  sound.tick();
  if (match.finished) {
    sound.stop();
    if(cup) return finishHeat(match);
    if(match.hunt) {
      const result=profile.finishHunt(match);
      if(result.high) stored=result.saved;
      sound.play('win');
      return show('ring-end',panels.huntEndPanel(match,result,options));
    }
    const record=!match.duo && match.scores[0]>profile.soloBest;
    if(record) {
      profile.soloBest=match.scores[0];
      save();
    }
    sound.play('win');
    show('ring-end',panels.matchEndPanel(match,record,stored));
  }
}

function showPause() {
  sound.stop();
  if(run.lesson) return show('lesson-pause',panels.lessonPanel(run,true,false));
  show('pause',panels.pausePanel(run,day));
}

function showBattles() {
  mainMenu();
  show('battles',panels.battlePanel(profile));
}

function startRush(kind,world) {
  mainMenu();
  rush=new Rush(Math.random,kind,world);
  start(rush.level.index);
}

function endRush() {
  sound.stop();
  if(rush.practice) {
    sound.play(run.hearts?'win':'wrong');
    return show('practice-end',panels.practiceEnd(run));
  }
  sound.play(rush.done?'final':'wrong');
  show('rush-end',panels.rushEndPanel(rush,rush.powered?profile.heroesBest:profile.rushBest));
}

function resume() {
  hidePanel();
  input.reset();
  mode='playing';
  sound.track(run.level.world,run.boss?.active && run.boss.hp);
  screen.focus({preventScroll:true});
  wake();
}

function start(i,demo=false,hunting=false) {
  hidePanel();
  mode=demo?'demo':'playing';
  if(demo) {
    pausedRun=run;
    demoInput=playback(i,!!rush);
  }
  home.hidden=true;
  stage.hidden=false;
  stage.classList.toggle('demo',demo);
  input.reset();
  transition=sceneTime=elapsed=0;
  const level=rush ? rush.level : typeof i==='object'?i:levels[i];
  run=new Run(level,onEvent,rush,options.hero);
  screen.setAttribute('aria-label','Quote Rush met '+crew[run.hero].name+'. Lopen met de pijltjes, springen met spatie en dashen met Shift.'+
    (run.power?' Gebruik '+crew[run.hero].power+' met C.':''));
  if(hunting) {
    const record=profile.records[level.index];
    run.hunting={
      needsGems:!record?.gems,
      hint:record?.gems && record.clean?'Speel voor een nieuw record.':
        remaining(record)+(record?.gems?'.':'. Volg de parels bovenin.'),
    };
  }
  if(series) run.hearts=series.hearts;
  view.load(run,options,demo || day || rush || level.custom ? null : profile.ghost(i),profile.crown(run.hero));
  hud.load(run,demo,day);
  view.draw(0,0);
  screen.focus({preventScroll:true});
  sound.track(level.world,false,true);
  sound.play('start');
  wake();
}

function startLesson(index,demo) {
  if(!['pause','lesson-end','lesson-pause'].includes(mode) || rush || run.level.custom) return;
  const trial=gemLesson(run.level,index,run.hero,onEvent);
  if(!trial) return;
  pausedRun??=run;
  run=trial.run;
  demoInput=trial.play;
  hidePanel();
  mode=demo?'demo':'playing';
  stage.classList.toggle('demo',demo);
  input.reset();
  transition=elapsed=0;
  sceneTime=run.t;
  view.load(run,options,null,profile.crown(run.hero));
  hud.load(run,demo,null);
  view.draw(0,sceneTime);
  screen.focus({preventScroll:true});
  sound.track(run.level.world,false,true);
  wake();
}

function stopDemo() {
  if(!pausedRun) return;
  run=pausedRun;
  pausedRun=null;
  transition=elapsed=0;
  sceneTime=run.t;
  stage.classList.remove('demo');
  view.load(run,options,day || rush ? null : profile.ghost(run.level.index),profile.crown(run.hero));
  hud.load(run,false,day);
  view.draw(1,sceneTime);
  showPause();
}

function onEvent(type,x,y,value) {
  view.event(type,x,y,value);
  hud.event(run,type,value);
  sound.play(type,value);
  if(type==='arena') sound.track(run.level.world,true);
  if(type==='defeat') sound.track(run.level.world,false);
  if(type==='finish') transition=.39;
  if(type==='out') transition=.56;
}

function quiz() {
  sound.stop();
  const {answer,decoys} = run.level;
  choices=[...decoys];
  choices.splice(Math.floor(Math.random()*3),0,answer);
  show('quiz',panels.quizPanel(run.level,choices,rush));
}

function answer(index) {
  if(mode!=='quiz' || !choices[index]) return;
  const button=panel.querySelector('[data-value="'+index+'"]');
  if(button.disabled) return;
  if(choices[index]!==run.level.answer) {
    run.wrong++;
    sound.play('wrong');
    button.classList.add('wrong');
    button.disabled=true;
    $('feedback').textContent=run.wrong===1?'Bijna! Kies een ander woord.':'Nog één mogelijkheid. Maak ’m af!';
    $('feedback').classList.add('error');
    panel.querySelector('button:enabled')?.focus({preventScroll:true});
    return;
  }

  if(run.level.custom) {
    series?.complete(run);
    result=series?profile.finishMarathon(series):null;
    if(result) stored=result.saved;
    sound.play('win');
    return show('remix-end',remixResult(run,series,result));
  }
  if(rush) {
    rush.complete(run);
    result=profile.finishFight(rush);
    stored=result.saved;
    sound.play('win');
    return show('won',panels.fightPanel(run,rush,result,profile));
  }
  if(day) {
    day.time+=run.time;
    day.score+=run.score;
    day.gems+=run.gems;
    const checkpoint=profile.saveDay(day);
    result=day.position===2 ? profile.finishDay(day.date,day.score,day.time) : {saved:checkpoint};
  } else {
    const before=profile.stars, beforeTour=profile.tourStars;
    const badges=profile.badges();
    const oldCrown=profile.crown(run.hero);
    result=profile.finish(run);
    const crown=profile.crown(run.hero);
    if(crown!==oldCrown) result.crown=crown;
    result.unlock=skins.find(s=>s.cost>before && s.cost<=profile.stars)?.name;
    result.styles=[6,18].some(n=>beforeTour<n && profile.tourStars>=n);
    result.badge=profile.badges().find((b,i)=>b[2] && !badges[i][2])?.[0];
  }
  stored=result.saved;
  sound.play('win');
  show('won',panels.wonPanel(run,result,day,profile));
}

function next() {
  if(mode!=='won') return;
  if(rush) return rush.done ? endRush() : start(rush.level.index);
  if(day ? day.position===2 : isFinale(run.level)) {
    sound.play('final');
    show('victory',panels.victoryPanel(profile,day,run.level));
    return;
  }
  if(day) day.position++;
  start(day ? day.levels[day.position] : run.level.index+1);
}

function retry() {
  if(mode!=='won' && mode!=='pause') return;
  if(series) {
    series=new Marathon(series.seed);
    return start(series.level);
  }
  if(run.level.custom) return start(run.level);
  if(rush) return startRush(rush.kind,run.level.world);
  if(day && mode==='won') {
    // De zojuist voltooide ronde vervangen, nooit twee keer optellen.
    day.time-=run.time;
    day.score-=run.score;
    day.gems-=run.gems;
  }
  start(run.level.index,false,!!run.hunting);
}

function back() {
  if(mode==='post') return command('arena');
  if(mode==='post-game' || mode==='post-end') return post.menu();
  if(mode==='lesson-pause') return resume();
  if(mode==='lesson-end') return stopDemo();
  if(mode==='stars') return showLevels(page*4);
  if(mode==='preview') {
    pendingProgress=null;
    return showCollection(3);
  }
  if(mode==='styles') return showCrew('[data-action="styles"]');
  if(mode==='crew') {
    if(crewOrigin==='cup') return showCup();
    if(crewOrigin==='race-setup') return showRace();
    if(crewOrigin==='battles') return showBattles();
    if(crewOrigin==='won') return show('won',rush?panels.fightPanel(run,rush,result,profile):panels.wonPanel(run,result,day,profile));
    if(crewOrigin==='marathon') return showSeries(series);
    if(crewOrigin==='invite') return show('invite',invitePanel(profile,editor.plan));
    if(crewOrigin==='hunt') return showHunt();
    if(crewOrigin==='arena') return command('arena');
    if(crewOrigin==='levels') return showLevels(page*4);
    mainMenu();
    home.querySelector('[data-action="crew"]').focus({preventScroll:true});
    return;
  }
  if(mode==='studio'||mode==='marathon') return showLevels(page*4);
  if(mode==='cup-board') return showCup();
  if(mode==='cup'||mode==='race-setup') return command('arena');
  if(mode==='race-pause') return resumeRace();
  if(inRace()) {
    sound.stop();
    return show('race-pause',cup?cupPause(cup):racePause(race,input.touch));
  }
  if(mode==='practice-end') return showBattles();
  if(mode==='hunt'||mode==='battles') return command('arena');
  if (inMatch()) {
    sound.stop();
    return show('ring-pause',cup?cupPause(cup):panels.matchPausePanel(match));
  }
  if(mode==='ring-pause') return resumeMatch();
  if (mode==='demo') return stopDemo();
  if (mode==='playing') return showPause();
  if (mode==='pause') return resume();
  if (mode==='quiz' || mode==='home') return;
  if (['settings','help'].includes(mode) && previous==='pause') return showPause();
  mainMenu();
}

function focusNext(direction) {
  const root=panel.open ? panel : home;
  const items=Array.from(root.querySelectorAll('button:enabled:not([hidden]),a')).filter(el=>el.offsetWidth>0);
  const i=items.indexOf(document.activeElement);
  items[(i+direction+items.length)%items.length]?.focus();
}

async function copyResult() {
  const total=mode==='victory';
  const score=total ? day ? day.score : profile.totalFor(run.level,'score') : run.score;
  const text='Quote Rush · '+(total ? day?'Dagrun '+day.date:run.level.tour?'Brainrot Tour · 12 quotes gered':'24 quotes gered' :
    'Level '+run.level.number+' in '+preciseTime(run.time)+' · '+run.stars+'/3 sterren')+
    ' · '+panels.points(score)+' punten\nhttps://doetdednssechetnogwel.nl/game/';
  await copyText('copy',text);
}

async function shareRoute() {
  const hash=series?'#reeks='+series.seed:'#baan='+encode(editor.plan);
  const link='https://doetdednssechetnogwel.nl/game/'+hash;
  await copyText('share-route',link);
}

async function copyText(action,text) {
  const b=panel.querySelector('[data-action="'+action+'"]');
  if(!b) return;
  try {
    await navigator.clipboard.writeText(text);
    b.textContent='Gekopieerd!';
  } catch {
    const field=document.createElement('textarea');
    field.value=text;
    field.readOnly=true;
    field.ariaLabel=action==='copy'||action==='post-copy'?'Kopieer je score':'Kopieer de link';
    b.replaceWith(field);
    field.select();
  }
}

function command(action,value) {
  if (action!=='blur' && action!=='focus') sound.unlock();
  if (['levels','page','world','collection','settings','tab','help','daily','option','skin','styles','style','crew','hero','random','seat','tour','hero-tour','hunt','hunt-stage','race','rush','race-world','race-course','pace'].includes(action)) sound.play('click');
  if(action==='post') return post.menu();
  if(action.startsWith('post-') && mode.startsWith('post')) return post.command(action,value);
  switch(action) {
    case 'crew':
      slot=value==='partner'?'partner':'hero';
      crewOrigin=mode;
      showCrew();
      break;
    case 'seat':
      slot=value==='partner'?'partner':'hero';
      showCrew('[data-action="seat"][data-value="'+slot+'"]');
      break;
    case 'styles': show('styles',panels.stylePanel(profile,slot,stored)); break;
    case 'style':
      if(mode==='styles' && profile.chooseStyle(slot,Number(value))) {
        save();
        show('styles',panels.stylePanel(profile,slot,stored),'[data-action="style"][data-value="'+value+'"]');
      }
      break;
    case 'random':
    case 'hero': {
      const pool=heroes.filter(id=>id!==options[slot]);
      const id=action==='random'?pool[Math.floor(Math.random()*pool.length)]:value;
      if(mode!=='crew'||!validHero(id)) break;
      options[slot]=id;
      save();
      showCrew(action==='random'?'[data-action="random"]':'[data-action="hero"][data-value="'+id+'"]');
      break;
    }
    case 'studio': showEditor(); break;
    case 'slot': case 'piece': case 'gap': case 'elevation': case 'theme':
    case 'boss': case 'question': case 'shuffle': case 'undo':
      if(mode==='studio') {
        sound.play('click');
        editor.change(action,value);
        const selector='[data-action="'+action+'"]'+(value?'[data-value="'+value+'"]':'');
        showEditor(selector);
      }
      break;
    case 'load-route':
      editor.load(profile.studio);
      showEditor('[data-action="save-route"]','Je bewaarde baan is geladen.');
      break;
    case 'save-route':
      profile.studio=encode(editor.plan);
      save();
      showEditor('[data-action="save-route"]',stored?'Opgeslagen in deze browser.':'Alleen deze sessie bewaard. Kopieer de link om je level te bewaren.');
      break;
    case 'share-route': shareRoute(); break;
    case 'studio-play': start(remixLevel(editor.plan)); break;
    case 'marathon': case 'series-new': showSeries(); break;
    case 'series-best': showSeries(new Marathon(profile.marathon.seed)); break;
    case 'series-retry': series=new Marathon(series.seed); start(series.level); break;
    case 'series-start': case 'series-next': start(series.level); break;
    case 'play': day=null; start(profile.next); break;
    case 'tour': showLevels(profile.nextTour); break;
    case 'hero-tour': {
      if(mode!=='collection'||!validHero(value)) break;
      options.hero=value;
      save();
      const target=profile.nextForHero(value).index;
      showLevels(target,target);
      break;
    }
    case 'stars':
      if(levels[Number(value)]) {
        mainMenu();
        page=Math.floor(Number(value)/4);
        show('stars',panels.starPanel(profile,levels[Number(value)]));
      }
      break;
    case 'star-start':
      if((mode==='stars'||mode==='won' && run.hunting) && profile.unlocked(Number(value))) start(Number(value),false,true);
      break;
    case 'lesson': case 'lesson-demo': startLesson(Number(value),action==='lesson-demo'); break;
    case 'lesson-exit': stopDemo(); break;
    case 'levels': showLevels(mode==='stars'?page*4:run?.level.index ?? profile.next); break;
    case 'start':
      if (mode==='levels' && profile.unlocked(Number(value))) start(Number(value));
      break;
    case 'page':
    case 'world': {
      const pages=worldPages(page);
      page=action==='page' ? pages[(pages.indexOf(page)+Number(value)+pages.length)%pages.length] : Number(value);
      show('levels',panels.levelPanel(profile,page),'[data-action="'+action+'"][data-value="'+value+'"]');
      break;
    }
    case 'collection': mainMenu(); showCollection(0); break;
    case 'download': downloadProgress(); break;
    case 'import': $('progress-file').click(); break;
    case 'merge': {
      if(mode!=='preview'||!pendingProgress) break;
      const {saved,complete}=applyProgress(profile,pendingProgress);
      pendingProgress=null;
      stored=saved;
      showCollection(3);
      progressMessage(!saved?'Alleen deze sessie samengevoegd. Bewaar een nieuw bestand.':
        complete?'Je voortgang is samengevoegd.':'Voortgang bewaard. Niet alle spoken pasten in de opslag.');
      break;
    }
    case 'tab': showCollection(Number(value),'[data-action="tab"][data-value="'+value+'"]'); break;
    case 'skin':
      if(skins[value]?.cost<=profile.stars) {
        options.skin=Number(value);
        options.hero='jekko';
        save();
        showCollection(1,'[data-action="skin"][data-value="'+value+'"]');
      }
      break;
    case 'race': rival=null; showRace(); break;
    case 'race-world':
      trackIndex=(trackIndex+3*Number(value)+tracks.length)%tracks.length;
      showRace('[data-action="race-world"][data-value="'+value+'"]');
      break;
    case 'race-course':
      trackIndex=trackIndex-trackIndex%3+Number(value);
      showRace('[data-action="race-course"][data-value="'+value+'"]');
      break;
    case 'pace':
      pace=Number(value);
      showRace('[data-action="pace"][data-value="'+value+'"]');
      break;
    case 'race-best': openRace(profile.raceBest[tracks[trackIndex].index]?.code); break;
    case 'race-start': startRace(value==='duo'); break;
    case 'race-resume': resumeRace(); break;
    case 'race-retry': startRace(race.duo); break;
    case 'race-next':
      rival=null;
      trackIndex=(trackIndex+1)%tracks.length;
      startRace(race.duo);
      break;
    case 'race-share':
      if(mode==='race-end' && result.record?.code) copyText('race-share','https://doetdednssechetnogwel.nl/game/#race='+result.record.code);
      break;
    case 'hunt': showHunt(); break;
    case 'hunt-stage':
      huntStage=(huntStage+Number(value)+huntWorlds.length)%huntWorlds.length;
      showHunt('[data-action="hunt-stage"][data-value="'+value+'"]');
      break;
    case 'hunt-start':
      if(mode==='hunt' && Object.hasOwn(huntModes,value)) startMatch(false,value);
      break;
    case 'cup': showCup(); break;
    case 'circuit':
      if(mode==='cup' && circuits[Number(value)]) {
        circuit=Number(value);
        showCup('[data-action="circuit"][data-value="'+circuit+'"]');
      }
      break;
    case 'cup-start':
      if(mode!=='cup' && !(mode==='cup-board' && cup.done)) break;
      cup=new Cup(circuit,value==='duo');
      showScoreboard();
      break;
    case 'cup-play':
      if(mode!=='cup-board' || cup.done) break;
      if(cup.heat===2) startRace(cup.duo);
      else startMatch(cup.duo,cup.heat===1?(cup.duo?'versus':'solo'):null);
      break;
    case 'arena': mainMenu(); show('arena',panels.arenaPanel(profile,input.touch)); break;
    case 'solo': case 'duel': startMatch(action==='duel'); break;
    case 'rush': showBattles(); break;
    case 'fight': startRush(value); break;
    case 'practice': startRush('practice',Number(value)); break;
    case 'ring-resume': resumeMatch(); break;
    case 'ring-retry': startMatch(match.duo,match.hunt); break;
    case 'daily': mainMenu(); showDaily(); break;
    case 'daily-resume':
      if(mode!=='daily' || currentDay.date!==dayKey()) return showDaily();
      day=profile.dayCheckpoint(currentDay.date);
      if(!day) return showDaily();
      start(day.levels[day.position]);
      break;
    case 'daily-start':
      // Na middernacht eerst het nieuwe parcours tonen. Een dagrun die al
      // bezig is blijft onder zijn oorspronkelijke datum meetellen.
      if(currentDay.date!==dayKey()) return showDaily();
      day={...currentDay,position:0,time:0,score:0,gems:0};
      start(day.levels[0]);
      break;
    case 'offline': offline.toggle(); break;
    case 'option':
      if (typeof options[value]==='boolean') {
        options[value]=!options[value];
        syncOptions();
        save();
        show('settings',panels.settingsPanel(profile,stored,offline),'[data-value="'+value+'"]');
      }
      break;
    case 'sound':
      options.sound=!options.sound;
      sound.unlock();
      syncOptions();
      sound.play('click');
      save();
      if(mode==='settings') show('settings',panels.settingsPanel(profile,stored,offline));
      break;
    case 'full': fullscreen(); break;
    case 'settings':
    case 'help':
      previous=mode;
      show(action,action==='help'?panels.helpPanel(input.touch):panels.settingsPanel(profile,stored,offline));
      break;
    case 'back': case 'pause': case 'blur': back(); break;
    case 'home': mainMenu(); break;
    case 'resume': resume(); break;
    case 'retry': retry(); break;
    case 'demo': if(mode==='pause' && !run.level.custom) start(run.level.index,true); break;
    case 'demo-end': stopDemo(); break;
    case 'answer': answer(Number(value)); break;
    case 'next': next(); break;
    case 'copy': copyResult(); break;
    case 'focus': focusNext(value); break;
    case 'confirm':
      if (mode==='demo') stopDemo();
      else if (document.activeElement?.matches('button,a')) document.activeElement.click();
      else if (mode==='home') command('play');
  }
}

function wake() {
  lastTime=performance.now();
  if (!activeFrame) activeFrame=requestAnimationFrame(frame);
}

function frame(now) {
  const dt=Math.max(0,Math.min((now-lastTime)/1000,.08));
  lastTime=now;
  input.poll();
  if (inRace()) tickRace(dt);
  else if (inMatch()) tickMatch(dt);
  else if (active()) {
    sceneTime+=dt;
    elapsed+=dt*(run.lesson && mode==='demo'?.55:options.slow?.75:1);
    while(elapsed>=STEP && !run.finished) {
      run.step(mode==='demo'?demoInput():input.sample());
      elapsed-=STEP;
      if(run.lesson && lessonDone(run)) {
        run.finished=true;
        transition=.36;
      }
    }
    hud.draw(run);
    view.draw(dt,sceneTime);
    sound.tick();
    if(run.finished && (transition-=dt)<=0) {
      if(run.lesson) {
        sound.stop();
        sound.play(run.lesson.target.taken?'win':'wrong');
        show('lesson-end',panels.lessonPanel(run,false,mode==='demo'));
      }
      else if(mode==='demo') stopDemo();
      else if(series && !run.hearts) {
        sound.stop();
        sound.play('wrong');
        show('remix-end',remixResult(run,series));
      }
      else if(rush && (rush.practice || !run.hearts)) endRush();
      else quiz();
    }
  }
  activeFrame=active() || inMatch() || inRace() || input.pad.connected ? requestAnimationFrame(frame) : 0;
}

setup();
