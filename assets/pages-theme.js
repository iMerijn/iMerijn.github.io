// Meteen in de head toepassen. Zonder eigen keuze volgen alle tabbladen het apparaat.
(function () {
    const key = 'theme'
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    let preference = null

    function read() {
        try {
            const saved = localStorage.getItem(key)
            preference = saved === 'light' || saved === 'dark' ? saved : null
        } catch { /* De huidige keuze blijft in dit tabblad werken. */ }
    }

    function apply() {
        const dark = preference ? preference === 'dark' : system.matches
        if (dark) document.documentElement.dataset.theme = 'dark'
        else delete document.documentElement.dataset.theme
        const button = document.getElementById('theme-toggle')
        if (button) {
            button.title = dark ? 'Licht thema' : 'Donker thema'
            button.setAttribute('aria-label', button.title)
        }
    }

    window.toggleTheme = function () {
        preference = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
        try { localStorage.setItem(key, preference) } catch {}
        apply()
    }

    read()
    apply()
    document.addEventListener('DOMContentLoaded', apply)
    system.addEventListener('change', apply)
    window.addEventListener('storage', event => {
        if (event.key === key || event.key === null) { read(); apply() }
    })
    window.addEventListener('pageshow', event => {
        if (event.persisted) { read(); apply() }
    })
})()
