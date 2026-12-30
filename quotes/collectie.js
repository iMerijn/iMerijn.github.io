// Stemmen gebruiken de bestaande Firebase-sleutel. Voor links en bladwijzers
// willen we geen stuk van de tekst in de URL en geen volgnummer dat verschuift.
export const voteKey = text => text.trim().slice(0, 60).replace(/[.#$\/\[\]\s]/g, '_')
export function quoteId(text) {
    let n = 2166136261
    for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619)
    return (n >>> 0).toString(36) + '-' + text.length.toString(36)
}

export function parseQuotes(markdown) {
    const texts = markdown.split(/^\s*---\s*$/m)
        .map(block => block.split(/\r?\n/).map(line => line.trim()).filter(Boolean).join(' '))
        .filter(Boolean)
    return [...new Set(texts)].map(text => ({ id: quoteId(text), text, key: voteKey(text) }))
}

export function dayQuote(list, date = new Date()) {
    const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(date)
    return list[Math.floor(Date.parse(day) / 86400000) % list.length]
}

export function similar(list, text) {
    const words = s => new Set(s.normalize('NFD').toLowerCase().replace(/\p{M}/gu, '').match(/[\p{L}\d]+/gu))
    const a = words(text)
    return list.find(item => {
        if (item.text === text) return true
        const b = words(item.text)
        const union = new Set([...a, ...b]).size
        return union && (a.size + b.size - union) / union >= .5
    })
}

export function changeVote(current, previous, next) {
    const ups = Math.max(0, (current?.ups || 0) - Number(previous === 1)) + Number(next === 1)
    const downs = Math.max(0, (current?.downs || 0) - Number(previous === -1)) + Number(next === -1)
    return { ups, downs, total: ups - downs }
}

export class Reader {
    #deck = []
    #back = []
    #forward = []
    list = []
    current = null

    get canGoBack() { return this.#back.length > 0 }

    update(list) {
        const ids = new Set(list.map(item => item.id))
        this.list = list
        this.#back = this.#back.filter(id => ids.has(id))
        this.#forward = this.#forward.filter(id => ids.has(id))
        this.current = this.get(this.current?.id)
        this.#deck = []
        if (this.current) this.#shuffle()
    }

    #shuffle() {
        this.#deck = this.list.map(item => item.id)
        for (let i = this.#deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
            ;[this.#deck[i], this.#deck[j]] = [this.#deck[j], this.#deck[i]]
        }
        // Begin een nieuwe ronde niet met de laatste quote van de vorige.
        if (this.#deck.length > 1 && this.#deck.at(-1) === this.current?.id) this.#deck.unshift(this.#deck.pop())
    }

    get(id) { return this.list.find(item => item.id === id) || null }

    #open(id) {
        if (this.current && this.current.id !== id) {
            this.#back.push(this.current.id)
            if (this.#back.length > 250) this.#back.shift()
        }
        this.current = this.get(id)
    }

    select(id) {
        if (!this.get(id) || this.current?.id === id) return
        this.#forward = []
        if (!this.#deck.length) this.#shuffle()
        this.#deck = this.#deck.filter(other => other !== id)
        this.#open(id)
    }

    next() {
        if (!this.list.length) return
        if (this.#forward.length) return this.#open(this.#forward.pop())
        if (!this.#deck.length) this.#shuffle()
        this.#open(this.#deck.pop())
    }

    previous() {
        if (!this.canGoBack) return
        if (this.current) this.#forward.push(this.current.id)
        this.current = this.get(this.#back.pop())
    }
}
