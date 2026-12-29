import { directions, sides } from './zwembad.js'

const byId = (id) => document.getElementById(id)
const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }

export function controls(stage, active, refresh, pause) {
  let drag = null,
    held = null
  const grid = byId('grid')
  const field = stage.canvas

  function stop() {
    held?.button?.classList.remove('pressed')
    drag?.button?.classList.remove('pressed')
    if (held?.spin) held.game.spin(0)
    if (drag?.spin) drag.game.spin(0)
    held = drag = null
  }

  function buttons() {
    const game = active()
    if (!game) return
    if (game.id === 'trampoline') {
      for (const b of document.querySelectorAll('[data-spin]')) {
        b.classList.toggle('green', Number(b.dataset.spin) === game.target)
        b.classList.toggle('pressed', Number(b.dataset.spin) === game.hold)
      }
    }
    if (game.id === 'voetbal') {
      for (const b of document.querySelectorAll('[data-curl]'))
        b.setAttribute('aria-pressed', String(Number(b.dataset.curl) === game.curl))
    }
    if (game.id === 'zwembad') {
      byId('undoMove').disabled = game.phase !== 'ready' || (!game.history.length && !game.previous)
      byId('resetBoard').disabled = game.phase !== 'ready' || !game.history.length
      byId('direction').disabled = game.phase !== 'ready'
      byId('hint').disabled = game.overBudget || game.phase !== 'ready'
      byId('fill').hidden = !game.connected || game.phase !== 'ready'
      const direction = game.dir === 1 ? 'Rechts' : 'Links'
      byId('direction').querySelector('span').textContent = direction
      byId('direction')
        .querySelector('svg')
        .classList.toggle('flip', game.dir === -1)
      byId('direction').setAttribute('aria-label', direction + 'om. Wissel draairichting')
      updateGrid(game)
    }
  }

  function updateGrid(game) {
    const { n, tiles, start, exit, stars } = game.board
    if (grid.childElementCount !== tiles.length) {
      grid.replaceChildren()
      grid.style.gridTemplateColumns = 'repeat(' + n + ',1fr)'
      grid.style.gridTemplateRows = 'repeat(' + n + ',1fr)'
      tiles.forEach((_, i) => {
        const btn = document.createElement('button')
        btn.type = 'button'
        btn.onclick = (e) => {
          const g = active()
          if (g?.id !== 'zwembad') return
          g.turn(i, e.shiftKey ? -g.dir : g.dir)
          refresh()
        }
        btn.oncontextmenu = (e) => {
          e.preventDefault()
          const g = active()
          if (g?.id !== 'zwembad' || e.pointerType === 'touch') return
          g.turn(i, -g.dir)
          refresh()
        }
        grid.append(btn)
      })
    }
    tiles.forEach((mask, i) => {
      const where = 'Rij ' + (Math.floor(i / n) + 1) + ', kolom ' + ((i % n) + 1)
      const open = directions.filter((_, k) => mask & sides[k]).join(' en ')
      const pair = game.board.pairs?.findIndex((p) => p.includes(i)) ?? -1
      const extra = [
        start === i ? 'kraan links' : '',
        exit === i ? 'doel rechts' : '',
        stars.includes(i) ? 'ster' : '',
        game.wet.includes(i) ? 'water' : 'droog',
        game.hint?.index === i ? 'tip' : '',
        game.leak?.index === i ? 'water stopt hier' : '',
        game.board.locked?.includes(i) ? 'zit vast' : '',
        pair >= 0 ? 'tandwiel ' + (pair ? 'B' : 'A') : '',
      ]
        .filter(Boolean)
        .join(', ')
      const btn = grid.children[i]
      btn.tabIndex = game.cursor === i ? 0 : -1
      btn.classList.toggle('blocked', game.blocked === i)
      btn.setAttribute('aria-disabled', String(!!game.board.locked?.includes(i)))
      btn.setAttribute('aria-label', where + ', ' + open + ', ' + extra)
    })
  }
  function focus() {
    const game = active()
    if (!game) return
    if (game.id === 'zwembad') grid.children[game.cursor]?.focus({ preventScroll: true })
    else field.focus({ preventScroll: true })
  }
  function nudge(game, arrow, amount) {
    stage.dirty = true
    const [dx, dy] = arrows[arrow]
    if (game.id === 'voetbal') game.aim(game.x + dx * amount, game.y + dy * amount)
    else if (game.id === 'basketbal') game.aim(game.vx + dx * amount, game.height + dy * amount)
    else if (game.id === 'zwembad') {
      const { n } = game.board,
        i = game.cursor
      const x = (i % n) + dx,
        y = Math.floor(i / n) - dy
      if (x >= 0 && y >= 0 && x < n && y < n) {
        game.cursor = y * n + x
        if (game.blocked !== null) {
          game.blocked = null
          refresh()
        } else updateGrid(game)
        focus()
      }
    }
  }

  function tick(dt) {
    const input = drag?.arrow ? drag : held
    if (!input?.arrow || input.game.phase !== 'ready') return
    input.time += dt
    if (input.time > 0.21) nudge(input.game, input.arrow, dt * (input.time > 0.6 ? 3.3 : 1.55))
  }

  function move(e, up = false) {
    const game = active()
    if (!game) return
    // Eén vinger mag het midden passeren voor de tweede helft van een
    // wisselsprong. Een smalle dode zone voorkomt wisselen door trillen.
    if (game.id === 'trampoline' && drag?.spin && !up) {
      const x = e.clientX - stage.area.w / 2
      if (x * drag.spin < -14) {
        drag.button.classList.remove('pressed')
        drag.spin *= -1
        drag.button = document.querySelector('[data-spin="' + drag.spin + '"]')
        drag.button.classList.add('pressed')
        game.spin(drag.spin)
      }
    }
    if (game.id === 'voetbal' && game.phase === 'ready') {
      const [x, y] = stage.view.aim(e.clientX, e.clientY)
      if (!drag && (Math.abs(x) > 3.5 || y < 0 || y > 3.2 || e.pointerType !== 'mouse')) return
      game.aim(x, y)
      if (drag) drag.onPitch = y > -0.55 && y < 3.22 && Math.abs(x) < 3.52
      if (up && drag?.onPitch) game.kick()
    }
    if (game.id === 'basketbal' && drag && !drag.arrow) {
      const [dx, dy] = stage.view.drag(e.clientX - drag.x, e.clientY - drag.y)
      game.aim(drag.vx + dx, drag.height + dy)
      stage.dirty = true
    }
  }

  function down(e) {
    const game = active()
    if (!game || drag || held || e.button !== 0 || !e.isPrimary) return
    let button = e.target.closest('button')
    if (game.id === 'trampoline' && e.target === field) {
      const direction = e.clientX < stage.area.w / 2 ? -1 : 1
      button = document.querySelector('[data-spin="' + direction + '"]')
    }
    const spin = Number(button?.dataset.spin)
    const arrow = button?.dataset.arrow
    if (!spin && !arrow && (e.target !== field || !['voetbal', 'basketbal'].includes(game.id))) return
    if (game.phase !== 'ready' && !(spin && game.phase === 'flying')) return
    e.preventDefault()
    const node = e.target === field ? field : button
    node.setPointerCapture(e.pointerId)
    drag = {
      game,
      button,
      spin,
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      vx: game.vx,
      height: game.height,
    }
    button?.classList.add('pressed')
    if (spin) game.spin(spin)
    else if (arrow) {
      drag.arrow = 'Arrow' + arrow
      drag.time = 0
      nudge(game, drag.arrow, 0.045)
    } else move(e)
    focus()
  }
  document.addEventListener('pointerdown', down)
  document.addEventListener('pointermove', (e) => {
    if (drag ? e.pointerId === drag.id : e.target === field) move(e)
  })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    document.addEventListener(name, (e) => {
      if (!drag || drag.id !== e.pointerId) return
      // Als de browser een gebaar overneemt, heeft de speler niet zelf
      // losgelaten. Bewaar de sprong voordat de vinger wordt vrijgegeven.
      if (name !== 'pointerup' && drag.spin && drag.game.phase === 'flying') {
        pause()
        return
      }
      if (name === 'pointerup') move(e, true)
      stop()
    })
  }
  // Hulptechnologie kan een knop activeren zonder een pointer of een
  // toets vast te houden. Een tweede activering laat de knop weer los.
  for (const b of document.querySelectorAll('[data-spin]')) {
    b.onclick = (e) => {
      const game = active()
      if (e.detail !== 0 || drag || held || game?.id !== 'trampoline') return
      const dir = Number(b.dataset.spin)
      game.spin(game.hold === dir ? 0 : dir)
      buttons()
    }
  }
  for (const b of document.querySelectorAll('[data-curl]')) {
    b.onclick = () => {
      const game = active()
      if (game?.id !== 'voetbal' || game.phase !== 'ready') return
      game.curl = Number(b.dataset.curl)
      refresh()
      focus()
    }
  }
  for (const b of document.querySelectorAll('[data-arrow]')) {
    b.onclick = (e) => {
      const game = active()
      if (e.detail === 0 && game?.id === 'basketbal') nudge(game, 'Arrow' + b.dataset.arrow, 0.045)
    }
  }
  byId('throw').onclick = () => active()?.shoot()
  byId('undoMove').onclick = () => {
    active()?.undo()
    refresh()
  }
  byId('resetBoard').onclick = () => {
    active()?.restart()
    refresh()
    focus()
  }
  byId('direction').onclick = () => {
    const game = active()
    if (game?.id === 'zwembad') game.dir *= -1
    refresh()
  }
  byId('hint').onclick = () => {
    active()?.guide()
    refresh()
  }
  byId('fill').onclick = () => {
    active()?.complete()
    refresh()
  }

  document.addEventListener('keydown', (e) => {
    const game = active()
    if (!game || drag || e.metaKey || e.ctrlKey || e.altKey || !['ready', 'flying'].includes(game.phase))
      return
    const code = e.code
    const activate = code === 'Space' || code === 'Enter'
    const spin = e.target.closest('[data-spin]')
    const cell = grid.contains(e.target)
    if (activate && e.target.closest('button,a') && !spin && !cell) return
    if (game.id === 'trampoline') {
      const dir = activate
        ? Number(spin?.dataset.spin ?? 1)
        : code === 'ArrowLeft'
          ? -1
          : code === 'ArrowRight'
            ? 1
            : 0
      if (!dir) return
      e.preventDefault()
      if (e.repeat || held?.spin === dir) return
      if (held) stop()
      const button = document.querySelector('[data-spin="' + dir + '"]')
      button.classList.add('pressed')
      held = { game, code, button, spin: dir }
      game.spin(dir)
      return
    }
    if (game.phase !== 'ready') return
    if (Object.hasOwn(arrows, code)) {
      e.preventDefault()
      if (game.id === 'zwembad') nudge(game, code, 1)
      else if (!e.repeat && !held) {
        nudge(game, code, game.id === 'voetbal' ? 0.085 : 0.045)
        held = { game, code, arrow: code, time: 0 }
      }
    } else if (activate) {
      e.preventDefault()
      if (e.repeat) return
      if (game.id === 'voetbal') game.kick()
      else if (game.id === 'basketbal') game.shoot()
      else if (game.id === 'zwembad') {
        game.turn(game.cursor, e.shiftKey ? -game.dir : game.dir)
        refresh()
      }
    } else if (game.id === 'voetbal' && ['KeyA', 'KeyS', 'KeyD'].includes(code)) {
      game.curl = { KeyA: -1, KeyS: 0, KeyD: 1 }[code]
      refresh()
    } else if (code === 'KeyZ' && game.id === 'zwembad') {
      game.undo()
      refresh()
      focus()
    }
  })
  document.addEventListener('keyup', (e) => {
    if (held?.code === e.code) stop()
  })
  return { stop, tick, buttons, focus }
}
