import { Player } from './player.mjs?v=walk1'
import { time, icon } from './ui.mjs?v=home1'

// Use the same planning and tempo as Compose but audition every layer on
// the current voice. No program, patch or FX changes are sent during Play.
export function songTransport(root, { on, off, ready, prepare, notify, changed }) {
  const timers = new Set(),
    sounding = new Set()
  const clear = () => {
    for (const t of timers) clearTimeout(t)
    timers.clear()
    for (const pitch of sounding) off('song' + pitch)
    sounding.clear()
  }
  let active = false,
    interval,
    song,
    live = false
  const player = new Player({
    ready: true,
    port: { clear },
    setup: async () => {},
    send([cmd, p, v], at) {
      if (!active || !at) return
      const id = setTimeout(
        () => {
          timers.delete(id)
          if (!active) return
          try {
            if ((cmd & 240) === 144 && v) {
              sounding.add(p)
              on('song' + p, p, v)
            } else {
              sounding.delete(p)
              off('song' + p)
            }
          } catch (e) {
            player.onerror(e)
          }
        },
        Math.max(0, at - performance.now()),
      )
      timers.add(id)
    },
  })
  root.innerHTML = `<button class="pSongPlay"></button><span class="pSongName"></span><span class="pSongRoute"></span><span class="pSongTime"></span>`
  const play = root.querySelector('button'),
    title = root.querySelector('.pSongName'),
    source = root.querySelector('.pSongRoute'),
    clock = root.querySelector('.pSongTime')
  function update(s, usb) {
    song = s
    live = usb
    if (title.textContent !== s.name) {
      title.textContent = s.name
      title.title = s.name
    }
    const msg = (live ? 'Live FM-1' : 'Browser FM') + ' · One voice'
    if (source.textContent !== msg) source.textContent = msg
  }
  function paint() {
    changed()
    play.innerHTML = icon(active ? 'stop' : 'play') + (active ? 'Stop song' : 'Play song')
    clock.textContent = active ? time(player.elapsed) : ''
    play.setAttribute('aria-pressed', active)
    play.title = 'Play the loaded score through this voice. Use Library for the full mix.'
  }
  function stop() {
    if (!active) return
    active = false
    clearInterval(interval)
    player.halt(false)
    clear()
    paint()
  }
  player.onend = stop
  player.onerror = (e) => {
    stop()
    notify(e.message)
  }
  play.onclick = async () => {
    if (active) return stop()
    if (!ready()) return
    prepare()
    active = true
    paint()
    try {
      await player.start(song, 0, false)
      interval = setInterval(() => {
        clock.textContent = time(player.elapsed)
      }, 250)
    } catch (e) {
      player.onerror(e)
    }
  }
  paint()
  return {
    update,
    stop,
    get running() {
      return active
    },
    destroy() {
      stop()
      player.worker.terminate()
    },
  }
}
