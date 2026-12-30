// Render de pictogrammen met de speltekeningen. Niets van internet nodig.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const site = new URL('../../', import.meta.url)
const read = file => readFileSync(new URL(file, site), 'utf8')
const controller = read('games/icon.svg').match(/<svg[^>]*>([\s\S]+?)<\/svg>/)[1]
const trophy = read('sport/index.html').match(/<symbol id="trophy"[^>]*>([\s\S]*?)<\/symbol>/)[1]
const icons = {
  games: ['#201443', `
    <path d="M17 29h7m-3.5-3.5v7m53 39h9M78 67v9m-64-9h5m-2.5-2.5v5" stroke="#fdcc54" stroke-width="2"/>
    <circle cx="76" cy="27" r="13" fill="#6d45bd"/>
    <circle cx="33" cy="63" r="20" fill="#402581"/>
    <g transform="rotate(-12 50 50) translate(12.2 20.6) scale(2.1)">${controller}</g>`],
  sport: ['#133563', `
    <circle cx="50" cy="50" r="44" fill="#215392"/>
    <path fill="#3275bf" d="M0 80 100 8v10L0 90zm0 15L100 23v4L0 99Z"/>
    <g transform="translate(10 10) scale(.8)" stroke="#0f274b" stroke-width="4" stroke-linejoin="round">${trophy}</g>`],
  subway: ['#36c1fb', `
    <path fill="#8fe7ff" d="M0 46 100 9V0H0zm0 20L100 26V15L0 55z"/>
    <path fill="#6fc848" d="M0 68Q24 47 60 56T100 48V100H0Z"/>
    <path fill="#328544" d="m0 85 100-23v38H0Z"/>
    <g stroke="#11364b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
      <path d="m18 44 14-4m-17-2 17-5M20 50l7-1" stroke="#ffffdc" stroke-width="3"/>
      <path d="m20 68 19-38q3-6 7-2 6 8 15 1L70 43q3 4 9 5 7 3 6 12l-2 5-33 10-6-3-18 5Z" fill="#fffbed"/>
      <path d="m20 68 18-40q2-6 7-2 7 7 15-1l10 15q4 5 10 5 7 2 5 12L49 68l-5-3-23 6Z" fill="#ff7036"/>
      <path d="m38 28 3 14-11 5m31-17-8 6m12-1-8 6" fill="none" stroke="#fffbed" stroke-width="4"/>
      <path d="M32 57Q45 57 70 46L48 60Z" fill="#ffea4f" stroke="#ffea4f" stroke-width="2"/>
    </g>`]
}

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const [dir, [background, drawing]] of Object.entries(icons)) {
    await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw}</style>
      <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="${background}"/>${drawing}</svg>`)
    for (const width of [192, 512]) {
      await page.setViewportSize({ width, height: width })
      await page.screenshot({path:fileURLToPath(new URL(dir + '/icon-' + width + '.png', site))})
    }
  }
} finally { await browser.close() }
