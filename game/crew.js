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
