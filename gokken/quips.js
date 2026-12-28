import {activeHand,blackjack,rank,score} from './table.js'

// A few short lines from /quotes/quotes.md are mixed into the dealer's own lines.
export const lines={
    bet:[
        'Zet in, sigma!', 'We zijn zo terug.', 'Nieuwe lore!', 'Aura check!',
        'Fiches stapelen, chef.', 'De tafel is van jou.', 'Mijn RAM is leeg.',
        'Skibidi shuffle!', 'Larpse!', 'Doet DNSSEC het nog?', 'Fiche erbij? Ik tel mee.',
        'Nieuw deck. Wie dis?'
    ],
    group:[
        'Squad goals!', 'Hi all,', 'Happy Larping!', 'De lobby is vol aura.',
        'Wie host de chaos?', 'Squad in de lobby.', 'Eén tafel, nul ping.',
        'Ik zie alleen maar sigma’s.'
    ],
    deal:[
        'Daar gaan we!', 'Dan is nu wel de tombola gestart', 'We gaan als een Jekko',
        "Houston... We've got a go", 'Kaartjes voor de lore.', 'Ctrl + Alt + Deel',
        'Eentje voor jou…', 'Tung tung tung… deel!', 'Kaart. Kaart. Lore.'
    ],
    play:[
        'Lock in, bro.', 'Big brain time!', 'Wat is de move?', 'Data driven',
        'Think before you larp', 'Yusu, keine ahnung', 'Bro doet de wiskunde.',
        'Skibidi of pas?', 'Even de VAR bellen.', 'Kaart of pas, chat?',
        'Even mijn CPU frituren.', 'Mijn pokerface staat aan.'
    ],
    sixSeven:[
        'SIX SEVEN!', 'Zes en zeven. Ik hoor het al.', '6 + 7 = 67, toch?',
        'Mijn CPU zegt 67.', 'SIX SEVEN! Weer raak.'
    ],
    sixteen:[
        '16. Ik bel de VAR.', '16. Mijn wifi hapert.', 'Zestien. Chat, help.',
        '16. Dit wordt lore.', '16. Is er een hulplijn?', 'Wij weten niet wat we niet weten'
    ],
    high:[
        'Nog eentje dan?', 'Durf je, bro?', 'Plot armor nodig?', 'De vloer is lava.',
        'Bro heeft stalen zenuwen.', 'Chat houdt de adem in.', 'Ik hoor de eindbaas.',
        'Mijn CPU wordt heet.', 'Spannend, heren!'
    ],
    twenty:[
        '20. Ik ga even zitten.', '20?! Bel mijn monteur.', 'Eén punt van de lore.',
        '20. Mijn GPU zweet.', 'Twintig. Ik wil naar huis.', '20?! Dit is een bossfight.'
    ],
    dealer:[
        'Laat me koken.', 'Trust the process.', 'Ik kan tellen. Denk ik.',
        'Keep u posted.', 'Mijn beurt, chat.', 'Ik tel in code.',
        'Even Excel openen.', 'Waar zit de telknop?', 'De kaart zit in de cloud.',
        'Mijn RAM zit vol.', 'Eerst even bufferen…', 'Robot typt…'
    ],
    blackjack:[
        '21! +∞ aura', '21 in twee?! Mods!', '21 in twee. Speedrun!',
        'Aas + tien. Cinema.', 'Blackjack. Ik neem ontslag.', 'Twee kaarten. Eén GOAT.',
        '21. Heeft bro hacks?'
    ],
    win:[
        '+999 aura!', 'Bro is de GOAT.', 'Ik ben cooked.', 'Gigabrain!',
        'helemaal viral', 'Prime example', 'Je hebt me generfd.',
        'Chat, clip dit!', 'Ik meld dit bij IT.', 'Mijn aura is gecrasht.',
        'Bro sloopt het algoritme.', 'Nu ben ik een airfryer.'
    ],
    tie:[
        'Copy paste, bro.', 'Ctrl+C, Ctrl+V.', 'Zelfde breincel.', 'Aura in balans.',
        'Wie kopieert hier wie?', 'Twee NPC’s, één script.', 'Thanks for touching base',
        'De VAR zegt gelijk.', 'Plot twist. Geen plot.'
    ],
    bust:[
        'Afslag 21 gemist.', 'Oeps. Te ver gescrold.', 'Bro viel van de map.',
        'De rem zat links.', 'Je score ging de lucht in.', 'De teller is ontploft.',
        'Te veel saus, chef.', 'Boven de 21 is het Ohio.'
    ],
    lose:[
        'RIP je aura.', 'Bro is cooked.', 'Skill issue?', 'F in de chat.',
        'De NPC wint deze.', 'Ik bel m’n maker!', 'De robot heeft plot armor.',
        'L + ratio + robot.', 'Met groene groet,', 'Ik zet dit op LinkedIn.'
    ],
    split:[
        'Eén speler, twee tabs.', 'Ctrl + X, Ctrl + V.', 'Mijn RAM is dubbel bezet.',
        'Welke hand, chef?', 'Bro speelt in stereo.', 'Twee keer de lore.'
    ],
    fold:[
        'Ragequit met korting.', 'Even op stil.', 'Bro drukt op escape.', 'De helft gered.'
    ],
    five:[
        'Vijf op een rij!', 'Bro verzamelt kaarten.', 'Full inventory!', 'Dat past nét.'
    ],
    results:[
        'Wie is de GOAT?', 'Dank all', 'Wie clipte dit?', 'Tijd voor de aura check.',
        'Dit gaat in de chat.', 'De cijfers zijn binnen.', 'De VAR is eruit.'
    ],
    tour:[
        'Customer journey', 'Inchecken', 'Bro doet sidequests.',
        'Route terug? Welke route?', 'Sterrenspeedrun!', 'De GPS zegt slay.'
    ],
    perfect:[
        'Drie sterren. Michelin?', 'Bro heeft de lore uit.', 'Aura in 4K.',
        'Sterren voor de squad!', 'Driemaal sigma!', 'Dit was geen toeval.'
    ],
    arena:[
        'Bossfight in de kantine.', 'Ik hoor de airfryer.', 'Ga even met die tank praten',
        'Baas geladen. RAM op.', 'Wie heeft PvP aangezet?', 'Mijn hartjes! Mijn lore!'
    ],
    victory:[
        'Baas.exe is gestopt.', 'Bossfight? Lunchpauze.',
        'Die gaat de cloud in.', 'GG, chef!', 'Bro heeft admin.', 'Eén baas minder.'
    ],
    training:[
        'goedemorgen tech-wizards!', 'Even warmdraaien.', 'Intunen',
        'Ik zet de VAR aan.', 'Mijn rekenmachine laadt.', 'Tutorial arc!'
    ],
    series:[
        'Objectives & key results', 'Meeting ingeschoten', 'Ik deel de lore.',
        'Eén deck, twee breinen.', 'Dezelfde chaos voor elk.', 'Vijf rondjes om de kerk.'
    ],
    champion:[
        'Beker voor de lore!', 'Iedereen op de foto.', 'Zet maar op LinkedIn.',
        'Eredivisie van de pauze.', 'Staande ovatie in Teams.', 'De schaal is binnen!'
    ],
    shield:[
        'Firewall aan!', 'Geen schade, wel drama.', 'Bro heeft een forcefield.',
        'Auraschild geladen.', 'Die kaatst terug.', 'Ik tik even op het glas.'
    ],
    swap:[
        'thanks voor de quickfix!', 'Ctrl + Z maar dan anders.', 'Patch live!',
        'Deze is vers gedrukt.', 'Nieuwe kaart, wie dis?', 'Omruilen zonder bon.'
    ]
}

export function situation(state,mode,p,run={},previous) {
    switch(state.phase) {
        case 'bet':
            if(run.kind==='tour') return 'tour'
            if(run.kind==='practice') return 'training'
            if(run.kind==='boss') return 'arena'
            if(run.kind==='daily' || run.kind==='duel') return 'series'
            return mode==='solo'?'bet':'group'
        case 'dealer':return 'dealer'
        case 'play': {
            if(run.kind==='boss' && previous) {
                if(previous.players[0].shield && !p.shield) return 'shield'
                if(previous.players[0].swap && !p.swap) return 'swap'
            }
            const seat=state.players.find(other=>other.id===state.turn)
            const hand=activeHand(state,seat).cards
            if(seat.split) return 'split'
            const ranks=hand.map(rank)
            if(ranks.includes('6') && ranks.includes('7')) return 'sixSeven'
            const points=score(hand)
            if(points===16) return 'sixteen'
            if(points===20) return 'twenty'
            return points>=17?'high':'play'
        }
        case 'done':
            if(state.finished) return 'champion'
            if(run.kind==='tour' && run.stars===3) return 'perfect'
            if(run.kind==='boss' && !run.enemy) return 'victory'
            if(mode==='local') return 'results'
            if(p.surrendered) return 'fold'
            if(!p.result[1]) return 'tie'
            if(p.split) return p.result[1]>0?'win':'lose'
            if(state.rules?.variant==='five' && p.cards.length>=5 && p.result[1]>0) return 'five'
            if(p.result[1]>0) return blackjack(p.cards)?'blackjack':'win'
            return score(p.cards)>21?'bust':'lose'
    }
}

// Exhaust each set before reusing a line, including across round boundaries.
export function createPicker() {
    const remaining=new Map()
    const last=new Map()
    return key=>{
        let pool=remaining.get(key)
        if(!pool?.length) {
            pool=[...lines[key]]
            remaining.set(key,pool)
        }
        let index=Math.floor(Math.random()*pool.length)
        if(pool[index]===last.get(key)) index=(index+1)%pool.length
        const [text]=pool.splice(index,1)
        last.set(key,text)
        return text
    }
}
