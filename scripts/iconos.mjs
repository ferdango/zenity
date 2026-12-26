/**
 * Genera src/lib/iconos.ts: los íconos de la app (familia Solar, de esquinas redondeadas) como trazos SVG.
 * Para agregar un ícono: añádelo a MAPA y ejecuta
 *   cd "$(mktemp -d)" && npm pack @iconify-json/solar && tar xzf *.tgz
 *   node scripts/iconos.mjs <esa carpeta>/package/icons.json
 * Solar, de 480 Design, licencia CC BY 4.0.
 */
import { readFileSync, writeFileSync } from 'node:fs'

/** nombre en la app → nombre en Solar */
const MAPA = {
  account_balance: 'bank', account_balance_wallet: 'wallet', account_tree: 'structure', add: 'add', add_business: 'shop-2', add_card: 'card-receive',
  alternate_email: 'mention-circle', api: 'programming', apps: 'widget', arrow_back: 'arrow-left', arrow_downward: 'arrow-down',
  arrow_drop_down: 'alt-arrow-down', arrow_forward: 'arrow-right', arrow_outward: 'arrow-right-up', arrow_upward: 'arrow-up',
  assignment_return: 'reply-2', auto_awesome: 'stars-minimalistic', autorenew: 'refresh', badge: 'user-id', balance: 'justice-scale',
  bar_chart: 'chart', block: 'forbidden-circle', bolt: 'bolt', build: 'wrench', cake: 'cake', calculate: 'calculator-minimalistic',
  calendar_month: 'calendar', campaign: 'megaphone', cancel: 'close-circle', category: 'widget-5', celebration: 'confetti', chat: 'chat-round-line',
  check: 'check', check_circle: 'check-circle', checklist: 'list-check', chevron_right: 'alt-arrow-right', close: 'close', cloud_sync: 'cloud-sync',
  code: 'code', confirmation_number: 'ticket', contactless: 'card-2', content_copy: 'copy', credit_card: 'card', credit_score: 'card', dark_mode: 'moon',
  database: 'database', dataset: 'widget-2', delete: 'trash-bin-minimalistic', description: 'document-text', domain: 'buildings-2', done: 'check',
  donut_large: 'pie-chart-2', download: 'download-minimalistic', edit: 'pen', edit_note: 'pen-2', edit_square: 'pen-new-square', email: 'letter',
  emoji_events: 'cup-star', error: 'danger-circle', event: 'calendar-mark', event_repeat: 'calendar-date', expand_less: 'alt-arrow-up',
  expand_more: 'alt-arrow-down', fact_check: 'clipboard-check', favorite: 'heart', flag: 'flag', forum: 'dialog-2', forward_to_inbox: 'inbox-in',
  gavel: 'gavel', group: 'users-group-rounded', groups: 'users-group-two-rounded', headset_mic: 'headphones-round', help: 'question-circle',
  home: 'home-angle-2', id_card: 'user-id', image: 'gallery', info: 'info-circle', insights: 'graph-new-up', inventory_2: 'box', light: 'lamp',
  lightbulb: 'lightbulb', link: 'link-round-angle', link_off: 'unlink', list: 'list', local_fire_department: 'fire', local_shipping: 'truck',
  location_on: 'map-point', lock: 'lock-keyhole', lock_open: 'lock-keyhole-unlocked', login: 'login-2', logout: 'logout-2',
  manage_search: 'magnifier', mark_chat_read: 'chat-round-check', mark_email_read: 'letter-opened', menu: 'hamburger-menu', menu_book: 'book-2',
  mic: 'microphone', mic_off: 'microphone-off', military_tech: 'medal-star', monitoring: 'chart-square', more_horiz: 'menu-dots',
  notifications: 'bell', notifications_active: 'bell-ring', open_in_new: 'square-top-down', partly_cloudy_day: 'cloud-sun-2', payments: 'banknote-2',
  pending: 'chat-round-dots', pending_actions: 'clipboard-clock', percent: 'percent', person: 'user-rounded', person_search: 'user-search',
  phone_iphone: 'smartphone', picture_as_pdf: 'file-text', pin: 'password-minimalistic-input', play_circle: 'play-circle', playlist_add: 'list-plus',
  point_of_sale: 'calculator', privacy_tip: 'shield-warning', progress_activity: 'loader', qr_code_2: 'qr-code', query_stats: 'graph-up',
  quiz: 'question-square', radio: 'radio', radio_button_unchecked: 'circle', receipt: 'bill', receipt_long: 'bill-list', redeem: 'gift',
  refresh: 'restart', remove: 'minus', report: 'danger', request_quote: 'file-badge', resize: 'maximize-square', restart_alt: 'restart', rule: 'list-cross',
  savings: 'piggy-bank', schedule: 'clock-circle', school: 'square-academic-cap', science: 'test-tube', search: 'magnifier', search_off: 'magnifier-close',
  sell: 'tag-price', send: 'plain', shield: 'shield', shopping_bag: 'bag-4', skip_next: 'skip-next', smartphone: 'smartphone', sms: 'chat-line', source: 'folder-with-files',
  speed: 'speedometer-middle', splitscreen: 'rows-2', star: 'star', start: 'arrow-right-from-line', stop: 'stop', storefront: 'shop',
  summarize: 'notes', support_agent: 'user-speak-rounded', swap_horiz: 'transfer-horizontal', sync: 'refresh', tab: 'window-frame', table: 'table',
  task_alt: 'check-circle', thumb_down: 'dislike', thumb_up: 'like', toolbar: 'panel-top', tour: 'flag-2', trending_down: 'course-down',
  trending_up: 'course-up', undo: 'undo-left', unfold_more: 'chevrons-up-down', upload: 'upload-minimalistic', upload_file: 'file-send',
  verified: 'verified-check', verified_user: 'shield-check', view_agenda: 'rows-2', visibility: 'eye', visibility_off: 'eye-off',
  wallet: 'cardholder', warning: 'danger-triangle', wb_sunny: 'sun-2', workspace_premium: 'medal-ribbon-star',
}
/** Flechas y signos: no tienen versión rellena útil */
const SOLO_LINEA = /^(arrow_|chevron|expand|unfold|check$|checklist|done|close|add$|remove|menu$|more_horiz|swap_|sync|refresh|restart|autorenew|undo|trending|progress|link|list|rule|code|start|percent|playlist|cloud_sync|search$|manage_search|radio_button|block)/

const { icons, aliases = {} } = JSON.parse(readFileSync(process.argv[2], 'utf8'))
/**
 * Dos decimales bastan en un lienzo de 24 y dejan el archivo más liviano. Se conserva siempre el punto
 * (dos números pueden ir pegados: «1.001.567») y no se tocan los que llevan ceros delante (banderas de arco).
 */
const liviano = (s) =>
  s?.replace(/\bd="([^"]+)"/g, (_, d) => {
    const corto = d.replace(/\d*\.\d{3,}/g, (x) => (/^0\d/.test(x) ? x : Number(x).toFixed(2).replace(/^0(?=\.)/, x.startsWith('.') ? '' : '0')))
    return `d="${corto}"`
  })
    // Sin máscaras: su id se repetiría en la página y el ícono podría desaparecer
    .replace(/<mask .*?<\/mask>/gs, '')
    .replace(/ mask="[^"]*"/g, '')
    .replace(/stroke-width="3"/g, 'stroke-width="1.5"')
const cuerpo = (n) => liviano(icons[n]?.body ?? icons[aliases[n]?.parent]?.body)
const faltan = []
const lineas = Object.entries(MAPA).map(([app, solar]) => {
  const linea = cuerpo(`${solar}-linear`)
  if (!linea) faltan.push(`${app} → ${solar}`)
  const relleno = SOLO_LINEA.test(app) ? null : cuerpo(`${solar}-bold`)
  return `  ${app}: [${JSON.stringify(linea ?? '')}${relleno ? `, ${JSON.stringify(relleno)}` : ''}],`
})
if (faltan.length) {
  console.error('No están en Solar:', faltan.join(' · '))
  process.exit(1)
}
writeFileSync(
  new URL('../src/lib/iconos.ts', import.meta.url),
  `/** Generado por scripts/iconos.mjs: no editar a mano. Íconos Solar, de 480 Design (CC BY 4.0). [línea, relleno] */\nexport const ICONOS: Record<string, readonly [string, string?]> = {\n${lineas.join('\n')}\n}\n`,
)
console.log(lineas.length, 'íconos')
