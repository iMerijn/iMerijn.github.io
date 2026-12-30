// Gedeeld door de Arcade en Slopify. De invoer is de Nederlandse kalenderdatum.
const SlopTrio = (() => {
    const spellen = ['zin', 'echt', 'raad', 'gotchi', 'bingo', 'koebelheld'];
    function opdracht(dag) {
        const nr = Math.floor(Date.parse(dag) / 86400000);
        // Eén taalspel, één herkennings- of geheugenspel en één muziekspel.
        const groep = [spellen[nr % 2], spellen[2 + (Math.floor(nr / 2) % 2)], spellen[4 + (Math.floor(nr / 4) % 2)]];
        return groep.slice(nr % 3).concat(groep.slice(0, nr % 3));
    }

    return { spellen, opdracht };
})();
