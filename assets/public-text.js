// Suggesties bij openbare tekst. De controle gebruikt alleen de huidige invoer,
// zonder opslag, netwerkverzoek of automatische wijziging van de inzending.
const PublicText = (() => {
    const rules = [
        ['e-mailadres', /[\p{L}\d_.%+-]+@[\p{L}\d.-]+\.[\p{L}]{2,}/giu],
        ['rekeningnummer', /\bNL\d\d[ -]?[A-Z]{4}(?:[ -]?\d){10}\b/gi],
        ['bestelnummer', /\b((?:ordernummer|bestelnummer|order|bestelling)\s*(?:nr\.?|nummer)?\s*[:#]?\s*)(?=[A-Z\d-]*\d)[A-Z\d-]{5,}\b/gi],
        ['telefoonnummer', /(?<![\p{L}\d])(?:(?:\+|00)31[ .-]*(?:\(0\))?|0)(?:[ ().-]*\d){9}(?!\d)/gu],
        ['postcode', /\b[1-9]\d{3}(?:[A-Za-z]{2}| [A-Z]{2})\b/g]
    ]

    function check(value) {
        let text = String(value || '')
        const labels = []
        for (const [label, pattern] of rules) {
            if (label === 'e-mailadres' && !text.includes('@')) continue
            const next = text.replace(pattern, label === 'bestelnummer' ? '$1[…]' : '[…]')
            if (next !== text) labels.push(label)
            text = next
        }
        return { text, labels }
    }

    function bind(box, ...fields) {
        const message = document.createElement('span')
        message.setAttribute('role', 'status')
        const action = document.createElement('button')
        action.type = 'button'
        box.classList.add('privacy-check')
        box.append(message, action)
        let previous

        function render() {
            const found = new Set(fields.flatMap(field => check(field.value).labels))
            box.hidden = !previous && !found.size
            message.textContent = previous ? 'Gegevens vervangen door […]. Controleer zelf de rest.' :
                found.size ? 'Mogelijke persoonsgegevens (' + [...found].join(', ') + ').' : ''
            action.textContent = previous ? 'Ongedaan maken' : 'Gegevens verbergen'
        }

        function reset() {
            previous = null
            render()
        }

        action.onclick = () => {
            if (fields.some(field => field.disabled)) return
            const values = fields.map(field => field.value)
            const next = previous || values.map(value => check(value).text)
            const restore = previous ? null : values
            fields.forEach((field, index) => {
                if (field.value === next[index]) return
                field.value = next[index]
                field.dispatchEvent(new Event('input', { bubbles: true }))
            })
            previous = restore
            render()
        }
        fields.forEach(field => field.addEventListener('input', reset))
        box.closest('dialog')?.addEventListener('close', reset)
        reset()
        return reset
    }
    return { check, bind }
})()
