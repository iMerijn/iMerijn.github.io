import { skins } from './data.js';

// Stabiele namen voor de lokale spelstand. De klassieke spelstanden behouden hun oorspronkelijke spelregels.
export const crew = {
  jekko: { name:'Jekko', short:'Jekko', color:'#ffb34e', scene:'daken',
    power:'Negen levens', detail:'Krijg een hartje terug en vang één klap op met een schild.' },
  tung: { name:'Tung Tung Tung Sahur', short:'Tung', color:'#ffbb64', scene:'markt',
    power:'Drieslag', detail:'Sla drie schokgolven om je heen. Raak vijanden, kogels en zelfs de baas.' },
  tralalero: { name:'Tralalero Tralala', short:'Tralalero', color:'#54deff', scene:'rif',
    power:'Surfgolf', detail:'Surf 4 seconden over gaten en dwars door vijanden. Spring om hoger te komen.' },
  fritto: { name:'Fritto Flamingo', short:'Fritto', color:'#ff87b7', scene:'tombola',
    power:'Fladderfriet', detail:'Spring 5 seconden zo vaak als je wilt, ook hoog in de lucht.' },
  disco: { name:'Slakko Disco', short:'Slakko', color:'#d9a1ff', scene:'glitch',
    power:'Discobol', detail:'Trek 5 seconden parels, koffie en vonken van ver naar je toe.' },
  melon: { name:'Melonardo Vampiro', short:'Melonardo', color:'#a9f663', scene:'api',
    power:'Nachtvlucht', detail:'Verander 4 seconden in mist. Ga door gevaren en vijanden heen.' },
  robo: { name:'Robo Ristretto', short:'Robo', color:'#ff896b', scene:'depot',
    power:'Dubbele shot', detail:'Dash 5 seconden razendsnel achter elkaar, ook midden in een sprong.' },
  kiwi: { name:'Kiwi Kaboom', short:'Kiwi', color:'#ffeb65', scene:'lancering',
    power:'Pitkanon', detail:'Schiet 4 seconden automatisch pitten naar vijanden en bazen in de buurt.' },
};

export const heroes = Object.keys(crew);
export const validHero = id => typeof id==='string' && Object.hasOwn(crew,id);

// Twee stijlen zijn meteen beschikbaar, de andere ontgrendel je voor alle
// helden tegelijk. De sterren blijven staan. Jekko behoudt zijn eigen outfits.
const variants=(...rows)=>rows.map(([name,...codes],i)=>({
  name,cost:[0,0,6,18][i],colors:codes.map(hex=>'#'+hex),
}));
export const styles={
  jekko:skins,
  tung:variants(
    ['Origineel','cc6930','7c3427','ffb756','ee8740','b7552a'],
    ['IJsblok','48bfe8','2656a8','cbfffc','79eaff','2780b3'],
    ['Mahonie','ad3852','5e203f','ffa764','ed5869','812341'],
    ['Dondergod','8962e2','402775','ffe974','c9a0ff','6139c5']),
  tralalero:variants(
    ['Origineel','1547b4','0087ef','52dfff','326395','243f6e','6bb6da','9bbce5'],
    ['Koraal','be1a4a','fa4d5f','ffb54d','44768c','274365','73e6d9','c3f4e3'],
    ['Orka','443288','7e48da','f299ff','31304a','181c36','56597f','c8c0ed'],
    ['Goudvin','c46922','ffc330','fff5ad','19596f','112f51','32bdc2','8febed']),
  fritto:variants(
    ['Origineel','ff6c9e','ff3e59','b72a50','ffda47'],
    ['Piccalilly','ffba46','49e6bf','14807e','ff7a49'],
    ['Slush','76ecff','9073fd','5637b2','fff39e'],
    ['Saté','db7eff','ff9438','be363a','ffe45f']),
  disco:variants(
    ['Origineel','32e6bc','6c4ac9','ad88ff','ff7dbc','ec51cd','7b73ed'],
    ['Vinyl','ff9c6e','513058','f88094','ffc76e','c7455c','a34d99'],
    ['Sorbet','f488fa','3d7aac','99effd','d1ffc8','40edc7','418fe8'],
    ['Spotlicht','9e94f9','b55f2c','ffcb42','fff887','ffa531','db762b']),
  melon:variants(
    ['Origineel','82dc42','14744f','ff5263','843baf','d05cf0','7444a9'],
    ['Honing','7feb99','267b76','ffbf48','3457b5','83cff7','186b9f'],
    ['Nachtbes','ce78fa','482ca8','71dcfe','653296','fc77d8','e25e91'],
    ['Zonsverduistering','ffe164','bd5f25','ff775e','372260','f64494','7633aa']),
  robo:variants(
    ['Origineel','ff3e59','ea3546','91264d','5bf3ff'],
    ['Munt','52faca','25d9bd','186268','ffed76'],
    ['Latte','ed914d','ffce8b','a15a4b','81fbff'],
    ['Overklok','ffaf37','9660fa','4e2eb8','ff64ca']),
  kiwi:variants(
    ['Origineel','ff9827','9b5031','d98537','a2db3c','ffea94','a65335'],
    ['Aardbei','52efb9','a42d53','ff6284','ff9dae','fff3bb','cb3b62'],
    ['Blauwe bes','ffe24a','363485','5e66de','85d2ff','faf9ff','4d52b9'],
    ['Drakenfruit','ffbc3f','942369','f8459d','9ef99c','fffde1','f32488']),
};

export function styleOf(options,id,second=false) {
  const selected=second?options.partnerStyles?.[id]:options.styles?.[id];
  return selected??(id==='jekko'?options.skin:0)??0;
}
