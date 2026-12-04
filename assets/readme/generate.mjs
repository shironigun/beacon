// Draws every README image for Beacon from the tables below, so the art stays consistent and accurate.
//   node assets/readme/generate.mjs
// Writes hero.svg, problem.svg, flow.svg, architecture.svg and cards/<feature>.svg.
//
// Pictures first: icons and shapes carry the meaning, and words are labels of one to three words. Explanations
// belong in the README text, never inside an image.
//
// The Beacon mark is a lighthouse in a white rounded tile, the same drawing as Beacon's portfolio and LinkedIn
// card (shironigun.github.io, OgPictures.jsx), and the app's own mark (frontend/src/components/BeaconMark.tsx). The colours are the promo's: a dark
// ground swept by an amber beam, with teal and light text. Icons are Material Icons (filled) from
// @mui/icons-material, which the app itself uses, stored in icons.json. Every fact drawn here comes from the code.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ICONS = JSON.parse(readFileSync(join(HERE, 'icons.json'), 'utf8'));

const GROUND = '#0d151b', AMBER = '#f1b14f', TEAL = '#5db9a4', BLUE = '#4c9be8', VIOLET = '#c58af9', CORAL = '#f2876b', SLATE = '#9fb7c9';
const INK = '#ffffff', BODY = '#c9d4d9', MUTED = '#8a9ba3';
const FONT = `font-family="'Segoe UI', -apple-system, 'Helvetica Neue', Arial, sans-serif"`;
const MONO = `font-family="Consolas, 'Cascadia Mono', Menlo, monospace"`;

// Feature cards. Each item is [icon, label, arrow to the next item?].
const FEATURES = [
  { slug: 'filters', title: 'Filters', icon: 'FilterAlt', color: AMBER, tagline: 'Every number follows them',
    items: [['Schedule', 'Timeframe'], ['Category', 'Type'], ['Person', 'Member'], ['ToggleOn', 'State'], ['Inventory2', 'Product']] },
  { slug: 'summary', title: 'Summary', icon: 'BarChart', color: BLUE, tagline: 'Open, closed and time to close',
    items: [['Dashboard', 'Headline'], ['Timeline', 'Trend'], ['Groups', 'Members'], ['Category', 'Areas'], ['Inventory2', 'Products']] },
  { slug: 'detail', title: 'Ticket detail', icon: 'TableRows', color: TEAL, tagline: 'Every ticket, searchable',
    items: [['Search', 'Search'], ['FilterAlt', 'Filter'], ['OpenInNew', 'Open in ADO']] },
  { slug: 'ai', title: 'AI Impact', icon: 'AutoAwesome', color: VIOLET, tagline: 'Themes, risks and wins',
    items: [['FilterAlt', 'Filtered', true], ['Psychology', 'Claude', true], ['Lightbulb', 'Themes'], ['Warning', 'Risks'], ['EmojiEvents', 'Wins']] },
  { slug: 'export', title: 'Offline export', icon: 'IosShare', color: CORAL, tagline: 'One HTML file, filters included',
    items: [['FilterAlt', 'Your view', true], ['Description', 'One file', true], ['WifiOff', 'Offline'], ['Lock', 'No secrets']] },
  { slug: 'setup', title: 'Setup and roles', icon: 'Settings', color: SLATE, tagline: 'Configured in the app, not in code',
    items: [['Hub', 'Connect'], ['Groups', 'Roster'], ['Rule', 'States'], ['Category', 'Areas'], ['AdminPanelSettings', 'Roles']] },
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const icon = (name, x, y, size, fill) => `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="${fill}">${ICONS[name].map((d) => `<path d="${d}"/>`).join('')}</g>`;
// The lighthouse, drawn on a 200 x 200 grid: beam, tower with two white bands, lamp room, roof and base.
const LH_BLUE = '#4c9be8', LH_DARK = '#1e4f86', LH_LAMP = '#ffe8a3';
const lighthouse = `<circle cx="100" cy="66" r="46" fill="${LH_BLUE}" opacity="0.12"/>
<path d="M100 66 L24 40 M100 66 L20 86 M100 66 L176 40 M100 66 L180 86" stroke="${LH_BLUE}" stroke-width="7" stroke-linecap="round" opacity="0.5"/>
<path d="M82 178 L89 86 H111 L118 178 Z" fill="${LH_BLUE}"/>
<path d="M86 118 H114 M84 150 H116" stroke="#ffffff" stroke-width="9"/>
<rect x="84" y="56" width="32" height="30" rx="5" fill="${LH_DARK}"/>
<rect x="91" y="62" width="18" height="18" rx="3" fill="${LH_LAMP}"/>
<path d="M80 56 L100 36 L120 56 Z" fill="${LH_DARK}"/>
<rect x="66" y="174" width="68" height="10" rx="5" fill="${LH_DARK}"/>`;
const mark = (x, y, size) => `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${(size * 0.24).toFixed(1)}" fill="#ffffff"/>
<g transform="translate(${x + size * 0.06} ${y + size * 0.06}) scale(${(size * 0.88 / 200).toFixed(4)})">${lighthouse}</g>`;
// The promo's world: a dark dotted board swept by one amber beam.
const frame = (id, w, h, r = 26) => `<defs>
  <linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GROUND}"/><stop offset="1" stop-color="#132029"/></linearGradient>
  <radialGradient id="${id}-beam" cx="1" cy="0" r="0.95"><stop offset="0" stop-color="${AMBER}" stop-opacity=".2"/><stop offset="1" stop-color="${AMBER}" stop-opacity="0"/></radialGradient>
  <pattern id="${id}-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#ffffff" fill-opacity=".07"/></pattern>
</defs>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#${id}-bg)"/>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#${id}-dots)"/>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#${id}-beam)"/>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${r}" fill="none" stroke="#ffffff" stroke-opacity=".08"/>`;
const svg = (w, h, title, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}" ${FONT}>
<title>${esc(title)}</title>
${body}
</svg>
`;
const arrow = (x1, y, x2, color = AMBER, opacity = 1) => `<path d="M${x1} ${y}H${x2}m-7 -7 7 7-7 7" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
const badge = (x, y, size, ic, color, r = 14) => `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${r}" fill="${color}" fill-opacity=".15" stroke="${color}" stroke-opacity=".5"/>
${icon(ic, x + size * 0.22, y + size * 0.22, size * 0.56, color)}`;

// ---- Hero: mark and name, one line, the five filters, and a dashboard drawn in shapes ----
function hero() {
  const W = 1280, H = 460;
  const chips = [['Schedule', 'Timeframe'], ['Category', 'Type'], ['Person', 'Member'], ['ToggleOn', 'State'], ['Inventory2', 'Product']];
  let cx = 72;
  const chipRow = chips.map(([ic, label]) => {
    const w = label.length * 8.4 + 58, out = `<rect x="${cx}" y="300" width="${w}" height="40" rx="20" fill="${AMBER}" fill-opacity=".1" stroke="${AMBER}" stroke-opacity=".55"/>
${icon(ic, cx + 12, 309, 22, AMBER)}<text x="${cx + 42}" y="326" font-size="15" font-weight="600" fill="${BODY}">${esc(label)}</text>`;
    cx += w + 10;
    return out;
  }).join('\n');
  // The dashboard, as shapes: four stat tiles, created vs closed over time, feature-area bars.
  const px = 776, py = 52, pw = 440, ph = 356;
  const tiles = [AMBER, TEAL, BLUE, VIOLET].map((c, i) => {
    const x = px + 20 + i * 102;
    return `<rect x="${x}" y="${py + 20}" width="92" height="66" rx="12" fill="#ffffff" fill-opacity=".05" stroke="#ffffff" stroke-opacity=".1"/>
<rect x="${x + 12}" y="${py + 34}" width="34" height="6" rx="3" fill="${MUTED}" fill-opacity=".6"/><rect x="${x + 12}" y="${py + 52}" width="${46 + (i % 2) * 16}" height="14" rx="5" fill="${c}"/>`;
  }).join('\n');
  const created = [[0, 70], [1, 52], [2, 60], [3, 38], [4, 46], [5, 30], [6, 40], [7, 24]];
  const closed = [[0, 84], [1, 72], [2, 64], [3, 58], [4, 44], [5, 42], [6, 30], [7, 28]];
  const line = (pts) => pts.map(([i, y]) => `${px + 32 + i * 46},${py + 112 + y}`).join(' ');
  const bars = [0.86, 0.64, 0.48, 0.3].map((f, i) => `<rect x="${px + 32}" y="${py + 236 + i * 26}" width="${(pw - 64) * f}" height="14" rx="7" fill="${[TEAL, BLUE, AMBER, MUTED][i]}" fill-opacity="${i === 3 ? '.5' : '.85'}"/>`).join('\n');
  return svg(W, H, 'Beacon: the lighthouse mark and the line "Board analytics that follow your filters", the five filters, and a dashboard with stat tiles, a created versus closed trend and feature-area bars', `${frame('hero', W, H, 30)}
${mark(70, 74, 88)}
<text x="172" y="148" font-size="80" font-weight="800" letter-spacing="-1" fill="${INK}">Beacon</text>
<rect x="176" y="168" width="290" height="6" rx="3" fill="${AMBER}"/>
<text x="72" y="250" font-size="29" font-weight="500" fill="${BODY}">Board analytics that follow your filters.</text>
${chipRow}
<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="22" fill="#0a1116" fill-opacity=".7" stroke="#ffffff" stroke-opacity=".12"/>
${tiles}
<path d="M${px + 32} ${py + 212}H${px + pw - 32}" stroke="#ffffff" stroke-opacity=".1"/>
<polyline points="${line(closed)}" fill="none" stroke="${TEAL}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
<polyline points="${line(created)}" fill="none" stroke="${AMBER}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
${bars}`);
}

// ---- Why: four chores, and what Beacon turns each into ----
function problem() {
  const W = 1280, H = 392;
  const rows = [
    ['TableChart', 'Spreadsheets by hand', 'Dashboard', 'Live board dashboard'],
    ['Tune', 'Filters that change nothing', 'FilterAlt', 'Every number refilters'],
    ['HelpOutline', 'Numbers no one can trace', 'Code', 'WIQL behind every card'],
    ['Groups', 'Meetings spent building', 'Lightbulb', 'Meetings spent deciding'],
  ];
  const pill = (x, y, ic, label, color, bright) => `<rect x="${x}" y="${y}" width="470" height="56" rx="28" fill="${bright ? color : '#ffffff'}" fill-opacity="${bright ? '.08' : '.03'}" stroke="${bright ? color : '#ffffff'}" stroke-opacity="${bright ? '.5' : '.1'}"/>
<circle cx="${x + 28}" cy="${y + 28}" r="18" fill="${color}" fill-opacity=".16"/>
${icon(ic, x + 17, y + 17, 22, color)}
<text x="${x + 60}" y="${y + 35}" font-size="20" font-weight="${bright ? 700 : 500}" fill="${bright ? INK : MUTED}">${esc(label)}</text>`;
  const body = rows.map(([i1, l1, i2, l2], i) => {
    const y = 96 + i * 70;
    return `${pill(64, y, i1, l1, MUTED, false)}
${arrow(566, y + 28, 700, AMBER, 0.9)}
${pill(746, y, i2, l2, AMBER, true)}`;
  }).join('\n');
  return svg(W, H, 'Today: spreadsheets by hand, filters that change nothing, numbers no one can trace, meetings spent building. With Beacon: a live board dashboard, every number refilters, WIQL behind every card, meetings spent deciding', `${frame('prob', W, H)}
<text x="64" y="66" font-size="14" font-weight="700" letter-spacing="3" fill="${MUTED}">TODAY</text>
${mark(744, 46, 24)}
<text x="774" y="66" font-size="14" font-weight="700" letter-spacing="3" fill="${AMBER}">WITH BEACON</text>
${body}`);
}

// ---- Feature card: what it is, and what it covers, as icons ----
function card(f) {
  const W = 640, H = 300;
  const n = f.items.length, step = 552 / n, cy = 206, s = 58;
  const nodes = f.items.map(([ic, label, next], i) => {
    const cx = 44 + step * (i + 0.5);
    return `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="16" fill="${f.color}" fill-opacity=".12" stroke="${f.color}" stroke-opacity=".45"/>
${icon(ic, cx - 15, cy - 15, 30, f.color)}
<text x="${cx}" y="${cy + s / 2 + 26}" text-anchor="middle" font-size="15" font-weight="600" fill="${BODY}">${esc(label)}</text>
${next ? arrow(cx + s / 2 + 8, cy, cx + step - s / 2 - 8, MUTED, 0.7) : ''}`;
  }).join('\n');
  return svg(W, H, `${f.title}: ${f.tagline}. ${f.items.map(([, l]) => l).join(', ')}`, `${frame(`c-${f.slug}`, W, H, 24)}
${badge(44, 40, 84, f.icon, f.color, 22)}
<text x="150" y="82" font-size="31" font-weight="700" fill="${INK}">${esc(f.title)}</text>
<text x="150" y="112" font-size="18" font-weight="500" fill="${f.color}">${esc(f.tagline)}</text>
${nodes}`);
}

// ---- Flow: one pull on the server, every number computed in the browser ----
function flow() {
  const W = 1280, H = 300;
  const steps = [['Hub', 'Azure DevOps'], ['Sync', 'Refresh'], ['Tune', 'Normalise'], ['Storage', 'Snapshot'],
    ['Web', 'Browser'], ['FilterAlt', 'Filter'], ['Timeline', 'Compute'], ['Dashboard', 'Dashboard']];
  const x0 = 110, dx = (W - 2 * x0) / (steps.length - 1), cy = 160, r = 38;
  const split = x0 + dx * 3.5;
  const nodes = steps.map(([ic, label], i) => {
    const x = x0 + dx * i, on = i >= 4, c = on ? AMBER : '#dfe7ea';
    return `<circle cx="${x}" cy="${cy}" r="${r}" fill="${on ? AMBER : '#15222b'}" fill-opacity="${on ? '.16' : '1'}" stroke="${on ? AMBER : '#ffffff'}" stroke-opacity="${on ? '.9' : '.18'}" stroke-width="${on ? 2 : 1.5}"/>
${icon(ic, x - 16, cy - 16, 32, c)}
<text x="${x}" y="${cy + r + 34}" text-anchor="middle" font-size="18" font-weight="700" fill="${on ? AMBER : INK}">${esc(label)}</text>`;
  }).join('\n');
  const chevrons = steps.slice(0, -1).map((_, i) => {
    const x = x0 + dx * i + dx / 2;
    return `<path d="M${x - 5} ${cy - 7}l7 7-7 7" fill="none" stroke="${i < 3 ? '#c9d4d9' : AMBER}" stroke-opacity="${i < 3 ? '.5' : '.9'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('\n');
  const bracket = (x1, x2, label, color) => `<path d="M${x1} 92V78H${x2}V92" fill="none" stroke="${color}" stroke-opacity=".7" stroke-width="2"/>
<text x="${(x1 + x2) / 2}" y="62" text-anchor="middle" font-size="13" font-weight="800" letter-spacing="2.5" fill="${color}">${esc(label)}</text>`;
  return svg(W, H, 'The flow: Azure DevOps, refresh, normalise and snapshot on the server; then in the browser, filter, compute and the dashboard', `${frame('flow', W, H)}
${bracket(x0 - 30, split - 18, 'ONCE, ON THE SERVER', MUTED)}
${bracket(split + 18, W - x0 + 30, 'EVERY CLICK, IN YOUR BROWSER', AMBER)}
<path d="M${x0} ${cy}H${split}" stroke="#ffffff" stroke-opacity=".16" stroke-width="3"/>
<path d="M${split} ${cy}H${W - x0}" stroke="${AMBER}" stroke-opacity=".55" stroke-width="3"/>
${chevrons}
${nodes}`);
}

// ---- Architecture: the service in the middle, what it talks to around it ----
function architecture() {
  const W = 1280, H = 500;
  const node = (x, y, ic, title, sub, color) => `<rect x="${x}" y="${y}" width="268" height="86" rx="18" fill="#ffffff" fill-opacity=".05" stroke="${color}" stroke-opacity=".5"/>
${badge(x + 18, y + 19, 48, ic, color, 13)}
<text x="${x + 82}" y="${y + 40}" font-size="18" font-weight="700" fill="${INK}">${esc(title)}</text>
<text x="${x + 82}" y="${y + 63}" font-size="13.5" fill="${MUTED}" ${MONO}>${esc(sub)}</text>`;
  const line = (d, label, lx, ly) => `<path d="${d}" fill="none" stroke="${AMBER}" stroke-opacity=".7" stroke-width="2"/>${label ? `<text x="${lx}" y="${ly}" text-anchor="middle" font-size="13" fill="${AMBER}" ${MONO}>${esc(label)}</text>` : ''}`;
  const right = [['Hub', 'Azure DevOps', 'WIQL + batch', TEAL], ['Psychology', 'Claude', 'API key or CLI', VIOLET], ['IosShare', 'Offline report', 'one HTML file', CORAL]];
  const rx = 948, ry = (i) => 60 + i * 116;
  return svg(W, H, 'Architecture: the browser app talks to the Beacon service over /api with a sign-in token; the service stores state in JSON files or PostgreSQL 16, reads Azure DevOps, calls Claude when asked, and writes offline HTML reports', `${frame('arch', W, H)}
${line('M332 236H452', '/api · JWT', 392, 224)}
${line('M640 348V384')}
${right.map((_, i) => line(`M828 236C888 236 888 ${ry(i) + 43} ${rx} ${ry(i) + 43}`)).join('\n')}
${node(64, 193, 'Web', 'Web app', 'React 18 · one file', BLUE)}
<rect x="452" y="124" width="376" height="224" rx="28" fill="${BLUE}" fill-opacity=".07" stroke="${BLUE}" stroke-opacity=".55" stroke-width="1.5"/>
${mark(600, 146, 80)}
<text x="640" y="276" text-anchor="middle" font-size="32" font-weight="800" fill="${INK}">Beacon</text>
<text x="640" y="308" text-anchor="middle" font-size="14" fill="${MUTED}" ${MONO}>FastAPI · Python 3.11+</text>
${node(506, 384, 'Storage', 'Storage', 'JSON or PostgreSQL 16', AMBER)}
${right.map(([ic, t, s, c], i) => node(rx, ry(i), ic, t, s, c)).join('\n')}`);
}

const write = (rel, text) => { const p = join(HERE, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
// ---- Social preview (1280 x 640): the hero, inset on the board, with the live demo underneath ----
// GitHub and link unfurls want a PNG: render it with any headless browser, for example
//   npx playwright screenshot --viewport-size=1280,640 file://$PWD/assets/readme/social-preview.svg assets/readme/social-preview.png
function socialPreview() {
  const W = 1280, H = 640;
  const inner = hero().replace(/^[\s\S]*?<\/title>\n/, '').replace(/<\/svg>\s*$/, '');
  return svg(W, H, 'Beacon: board analytics that follow your filters. Live demo at beacon-demo-2f8e.onrender.com', `<rect width="${W}" height="${H}" fill="${GROUND}"/>
<defs><pattern id="sp-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#ffffff" fill-opacity=".06"/></pattern></defs>
<rect width="${W}" height="${H}" fill="url(#sp-dots)"/>
<svg x="40" y="80" width="1200" height="431" viewBox="0 0 1280 460">${inner}</svg>
<text x="640" y="556" text-anchor="middle" font-size="22" font-weight="600" fill="${MUTED}"><tspan fill="${AMBER}" font-weight="700">beacon-demo-2f8e.onrender.com</tspan>  ·  Azure DevOps  ·  every number follows your filters  ·  offline export</text>`);
}

write('hero.svg', hero());
write('social-preview.svg', socialPreview());
write('problem.svg', problem());
write('flow.svg', flow());
write('architecture.svg', architecture());
for (const f of FEATURES) write(`cards/${f.slug}.svg`, card(f));
console.log(`Wrote hero, problem, flow, architecture and ${FEATURES.length} cards.`);
