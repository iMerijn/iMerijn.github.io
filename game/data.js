// Vier etappes per wereld. De vierde eindigt in een arena.
export const worlds = [
  { id: 'daken', name: 'De daken', boss: 'Spamzilla', color: '#ffa95d', sky: '#6534a1',
    top: '#ffc987', side: '#654485', deep: '#241947', light: '#ff805b', floor: 'roof',
    intro: 'De inbox is ontploft. Haal de quotes terug voor de vrijmibo!' },
  { id: 'depot', name: 'Pakketdepot', boss: 'Retour aan afzender', color: '#53ebff', sky: '#165f80',
    top: '#8dfbf2', side: '#27728d', deep: '#0e2848', light: '#fba94d', floor: 'steel',
    intro: 'Iemand heeft alle citaten apart verzonden. De lopende band draait overuren.' },
  { id: 'api', name: 'De Api-rots', boss: 'De Bug', color: '#a4f55a', sky: '#287f73',
    top: '#b8f263', side: '#367768', deep: '#112f41', light: '#47e7a2', floor: 'rock',
    intro: 'De servers zijn overwoekerd. De laatste back-up ligt boven op de rots.' },
  { id: 'tombola', name: 'De tombola', boss: 'De hoofdprijs', color: '#ff91dc', sky: '#562581',
    top: '#ffb1e6', side: '#855198', deep: '#351844', light: '#ff417d', floor: 'tent',
    intro: 'Wie heeft de quotes in het prijzenrad gestopt? Haal ze eruit voor de trekking.' },
  { id: 'kantoor', name: 'De nachtploeg', boss: 'De Teams-call', color: '#64ecff', sky: '#193d81',
    top: '#94dcff', side: '#324b85', deep: '#101c42', light: '#6f83ff', floor: 'office',
    intro: 'De laatste collega is al naar huis. De vergadering loopt nog steeds.' },
  { id: 'lancering', name: 'Lanceerbasis', boss: 'Error 500', color: '#ff834f', sky: '#512d62',
    top: '#ffe2bb', side: '#7c5170', deep: '#251837', light: '#ff663d', floor: 'space',
    intro: 'Het internet is bijna gered. Nog één lancering en de DNSSEC doet het weer.' },
];

// De twee helften komen vrij in het level. Het woord tussen de laatste twee
// strepen hoort in de lege plek. De afleiders komen niet in de verzameling.
// De brontest vergelijkt de hele zin, inclusief gekke spelling, met quotes.md.
const scripts = [
  ['De eerste sprint', 'We gaan| als een |Jekko|', 'raket', 'gekko'],
  ['In de lucht', 'Even snel| op een (Teams) call |springen|', 'klikken', 'stuiteren'],
  ['Onder hoogspanning', 'De bobbel| moet iets |strakker|', 'losser', 'hoger'],
  ['Inbox vol', 'Internet is al lang| geen |speeltuin| meer.', 'kantoor', 'tombola'],

  ['Dubbel bezorgd', 'Een klant krijgt zowel pakketten| vanuit PostNL als vanuit |DPD|, dat kan toch niet?', 'DHL', 'UPS'],
  ['Lopend werk', 'Klompen zijn eigenlijk een soort| badslippers met |stalen neus|', 'houten zool', 'wifi'],
  ['Spoedbestelling', 'thanks| voor de |quickfix|!', 'spoedklus', 'feedback'],
  ['Breekbaar', 'Ga even| met die |tank| praten', 'doos', 'pallet'],

  ['In de wolken', 'Vroeger was het de Apenrots.| Nu is het de |Api-rots|', 'Api-berg', 'Apensite'],
  ['Verdwijntruc', 'Ik kan niet| even een |houdini| zetten', 'sprint', 'kop koffie'],
  ['Onbekend terrein', 'Wij weten niet| wat we niet |weten|', 'meten', 'zien'],
  ['Systeemfout', 'De techniek volgt daarbij| altijd het |doel|. Nooit andersom.', 'geld', 'plan'],

  ['Draaimolen', 'Dan is nu| wel de |tombola| gestart', 'kermis', 'loterij'],
  ['Hoogtevrees', 'Grote banaan?| Dat ligt aan je |referentiekader|', 'perspectief', 'fruitmand'],
  ['Het geluksgetal', 'Als het ergens| tussen de 12 en |42| is...', '34', '99'],
  ['Laatste ronde', 'Think| before you |larp|', 'leap', 'ship'],

  ['Op groen', 'Beterschap en we zien je| snel weer |groen| op Teams!', 'online', 'blauw'],
  ['Heen en weer', 'Beetje van the kastje| to the |wall| dit…', 'muur', 'window'],
  ['Ontslag op staande voet', 'Wie heeft dit gemaakt? AI.| Nou, dan is AI |ontslagen| bij deze!', 'gepromoveerd', 'stuk'],
  ['Nog één belletje', 'Ik neem de Devices mee,| maar redelijk |offline| overdag!', 'bereikbaar', 'actief'],

  ['Volle kracht', 'Keep| on |pushing|! 🚀', 'going', 'shipping'],
  ['Buiten de dampkring', 'Staan we liive| to |convert|?', 'launch', 'connect'],
  ['Geen weg terug', 'We moeten momentum behouden| zodat we niet de |window| verliezen', 'deadline', 'focus'],
  ['De lancering', "Houston...| We've got a |go|", 'problem', 'quote'],
];

export const levels = scripts.map(([title, script, ...decoys], index) => {
  const [a, b, answer, tail] = script.split('|');
  const world = Math.floor(index / 4);
  return {
    index, world, title, boss: index % 4 === 3, number: (world + 1) + '-' + (index % 4 + 1),
    a, b, tail, answer, decoys, quote: a + b + answer + tail,
  };
});

export const skins = [
  { name: 'Jekko', cost: 0, fur: '#ffa434', shade: '#dd5520', shirt: '#66ceff', tie: '#ff2546', phone: '#22edec' },
  { name: 'Dropje', cost: 5, fur: '#736996', shade: '#44385d', shirt: '#ba96ff', tie: '#57ffbf', phone: '#ffe852' },
  { name: 'Kiwi', cost: 12, fur: '#bdf044', shade: '#439346', shirt: '#47dabe', tie: '#ffe136', phone: '#f9619b' },
  { name: 'Suikerspin', cost: 24, fur: '#ff8cb4', shade: '#bf4479', shirt: '#9abaff', tie: '#ffef83', phone: '#84ffec' },
  { name: 'IJsbeer', cost: 36, fur: '#e8ffff', shade: '#70b3d5', shirt: '#77f2ff', tie: '#831dc4', phone: '#f36bff' },
  { name: 'Zonnevlam', cost: 50, fur: '#ff6038', shade: '#b52237', shirt: '#ffac28', tie: '#fffcbd', phone: '#93e4ff' },
  { name: 'Goudkoorts', cost: 65, fur: '#ffda53', shade: '#c57100', shirt: '#ffeb78', tie: '#15123d', phone: '#fffabc' },
  { name: 'Kosmos', cost: 72, fur: '#6a57d9', shade: '#332796', shirt: '#3af5e9', tie: '#ff66d0', phone: '#fffaff' },
];

export const number = n => String(n).padStart(2, '0');
export const clock = seconds => number(Math.floor(seconds / 60)) + ':' + number(Math.floor(seconds % 60));
export const preciseTime = seconds => clock(seconds) + ',' + number(Math.floor(seconds * 100) % 100);
