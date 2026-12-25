// Pregão do perfil: cada issue "ordem|compra" ou "ordem|venda" vira uma vela no gráfico do README.
//   node scripts/pregao.mjs executar  lê as issues abertas, atualiza o mercado e redesenha
//   node scripts/pregao.mjs fechar    responde e fecha as issues já executadas (depois do push)
//   node scripts/pregao.mjs desenhar  só redesenha, sem rede
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const STATE = at('market/estado.json');
const PENDING = at('market/.pendentes.json');
const REPO = process.env.GITHUB_REPOSITORY ?? 'jubezola/jubezola';
const VISIBLE = 26; // velas no gráfico
const MAX_PER_RUN = 20;

/** PRNG com seed (mulberry32): a mesma issue gera sempre a mesma vela. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function candle(open, side, seed) {
  const r = rng(seed);
  const dir = side === 'compra' ? 1 : -1;
  const close = Math.max(50, open * (1 + dir * (0.003 + r() * 0.013)));
  const wick = () => open * r() * 0.006;
  return {
    o: +open.toFixed(2),
    h: +(Math.max(open, close) + wick()).toFixed(2),
    l: +(Math.min(open, close) - wick()).toFixed(2),
    c: +close.toFixed(2),
  };
}

function opening() {
  const r = rng(512);
  const candles = [];
  let price = 1000;
  for (let i = 0; i < VISIBLE; i++) {
    const c = candle(price, r() < 0.56 ? 'compra' : 'venda', 51200 + i);
    candles.push(c);
    price = c.c;
  }
  return { compras: 0, vendas: 0, candles, ordens: [], feitas: [] };
}

/** Só aceita o título exato; qualquer outro texto do visitante é ignorado. */
function parseSide(title) {
  const m = /^ordem\|(compra|venda)$/.exec(String(title).trim());
  return m ? m[1] : null;
}

function execute(state, issue) {
  const side = parseSide(issue.title);
  if (!side || state.feitas.includes(issue.number)) return null;
  const login = issue.user?.login ?? '';
  const user = /^[A-Za-z0-9-]{1,39}$/.test(login) ? login : null;
  const c = { ...candle(state.candles.at(-1).c, side, issue.number), v: 1 };
  state.candles = [...state.candles, c].slice(-VISIBLE);
  state[side === 'compra' ? 'compras' : 'vendas']++;
  const order = { n: issue.number, user, side, price: c.c };
  state.ordens = [order, ...state.ordens].slice(0, 5);
  state.feitas = [...state.feitas, issue.number].slice(-500);
  return order;
}

const brl = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const THEMES = {
  dark: { text: '#e6edf3', muted: '#9aa7b2', grid: '#26313a', up: '#3dbe8b', down: '#ee736b', line: '#b9a8ff', ink: '#0d1117' },
  light: { text: '#14232a', muted: '#4f656c', grid: '#dfe6e9', up: '#0f7a52', down: '#c0352c', line: '#5b45d6', ink: '#ffffff' },
};
const font = (w) => readFileSync(at(`scripts/plex-${w}.woff2`)).toString('base64');
const face = (w) => `@font-face{font-family:P;font-weight:${w};src:url(data:font/woff2;base64,${font(w)})}`;

function chart(state, theme) {
  const t = THEMES[theme];
  const W = 840, H = 400, X0 = 330, X1 = 742, Y0 = 34, Y1 = 366;
  const cs = state.candles;
  const hi = Math.max(...cs.map((c) => c.h)), lo = Math.min(...cs.map((c) => c.l));
  const y = (p) => +(Y1 - ((p - lo) / (hi - lo)) * (Y1 - Y0)).toFixed(1);
  const step = (X1 - X0) / cs.length, bw = 10;
  const x = (i) => +(X0 + step * (i + 0.5)).toFixed(1);
  const last = cs.at(-1), first = cs[0];
  const change = (last.c / first.o - 1) * 100;

  const grid = [0, 1, 2, 3].map((k) => `<path d="M${X0} ${(Y0 + ((Y1 - Y0) * k) / 3).toFixed(1)}H${X1}" stroke="${t.grid}"/>`).join('');
  const bars = cs.map((c, i) => {
    const col = c.c >= c.o ? t.up : t.down;
    const top = y(Math.max(c.o, c.c)), h = Math.max(2, +(y(Math.min(c.o, c.c)) - top).toFixed(1));
    // velas de visitantes são cheias; as da abertura simulada, só contorno
    const body = c.v
      ? `<rect x="${x(i) - bw / 2}" y="${top}" width="${bw}" height="${h}" rx="1" fill="${col}"/>`
      : `<rect x="${x(i) - bw / 2 + 0.75}" y="${top}" width="${bw - 1.5}" height="${h}" rx="1" fill="${t.ink}" stroke="${col}" stroke-width="1.5"/>`;
    return `<g class="c${i === cs.length - 1 ? ' live' : ''}" style="animation-delay:${i * 55}ms"><path d="M${x(i)} ${y(c.h)}V${y(c.l)}" stroke="${col}" stroke-width="1.5"/>${body}</g>`;
  }).join('');
  let ema = first.o;
  const pts = cs.map((c, i) => { ema += (c.c - ema) * 0.2; return `${x(i)} ${y(ema)}`; });
  const ly = y(last.c), tag = last.c >= last.o ? t.up : t.down;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Guilherme Jubé Pires. Gráfico do pregão do perfil, último preço ${brl(last.c)}">
<style>
${face(400)}
${face(600)}
text{font-family:P,'Arial Narrow',sans-serif;font-variant-numeric:tabular-nums}
.c{animation:in .45s cubic-bezier(.2,.8,.2,1) both}
.live rect{animation:pulse 1.8s 2s ease-in-out infinite}
.ema{stroke-dasharray:1;animation:draw 1.7s .15s ease-out both}
.now{animation:fade .5s 1.5s both}
.dash{animation:run 1.2s linear infinite}
@keyframes in{from{opacity:0;transform:translateY(18px)}}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes fade{from{opacity:0}}
@keyframes pulse{50%{opacity:.45}}
@keyframes run{to{stroke-dashoffset:-8}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
${grid}${bars}
<path class="ema" pathLength="1" d="M${pts.join('L')}" fill="none" stroke="${t.line}" stroke-width="2.5" stroke-linejoin="round"/>
<g class="now"><path class="dash" d="M${X0} ${ly}H${X1}" stroke="${tag}" stroke-dasharray="4 4"/>
<rect x="${X1 + 4}" y="${ly - 15}" width="90" height="30" rx="4" fill="${tag}"/><text x="${X1 + 49}" y="${ly + 6.5}" text-anchor="middle" font-size="19" font-weight="600" fill="${t.ink}">${brl(last.c)}</text></g>
<text x="0" y="84" font-size="66" font-weight="600" letter-spacing="-1" fill="${t.text}">Guilherme</text>
<text x="0" y="148" font-size="66" font-weight="600" letter-spacing="-1" fill="${t.text}">Jubé Pires</text>
<text x="1" y="188" font-size="24" fill="${t.muted}">Desenvolvedor em Portugal</text>
<text x="1" y="306" font-size="21" fill="${t.muted}">Pregão do perfil</text>
<text x="0" y="354" font-size="46" font-weight="600" fill="${t.text}">${brl(last.c)}<tspan dx="12" font-size="24" fill="${change >= 0 ? t.up : t.down}">${change >= 0 ? '+' : '−'}${brl(Math.abs(change))}%</tspan></text>
</svg>
`;
}

function button(label, theme, kind) {
  const t = THEMES[theme], buy = kind === 'compra';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 52" width="180" height="52" role="img" aria-label="${label}">
<style>${face(600)}
path{animation:n 1.6s ease-in-out infinite}
@keyframes n{50%{transform:translateY(${buy ? -4 : 4}px)}}
@media (prefers-reduced-motion:reduce){path{animation:none}}</style>
<rect width="180" height="52" rx="6" fill="${buy ? t.up : t.down}"/>
<path d="${buy ? 'M30 33V19M23 26l7-7 7 7' : 'M30 19v14M23 26l7 7 7-7'}" fill="none" stroke="${t.ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
<text x="54" y="34" font-family="P,'Arial Narrow',sans-serif" font-size="24" font-weight="600" fill="${t.ink}">${label}</text>
</svg>
`;
}

function block(state) {
  const total = state.compras + state.vendas;
  const v = `?v=${total}`; // muda o endereço da imagem a cada ordem, para o cache não segurar a antiga
  const link = (s) =>
    `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(`ordem|${s}`)}&body=${encodeURIComponent('Clique em "Create" para enviar a ordem. Não precisa escrever nada.')}`;
  const pic = (name, alt, attrs) =>
    `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg${v}"><img src="assets/${name}-light.svg${v}" alt="${alt}" ${attrs}></picture>`;
  const orders = state.ordens.length
    ? [
        '| Ordem | Visitante | Preço |',
        '| :-- | :-- | --: |',
        ...state.ordens.map((o) => {
          const name = o.side === 'compra' ? 'Compra' : 'Venda';
          const who = o.user ? `[${o.user}](https://github.com/${o.user})` : 'visitante';
          return `| [${name} #${o.n}](https://github.com/${REPO}/issues/${o.n}) | ${who} | ${brl(o.price)} |`;
        }),
        '',
        `Placar: **${state.compras}** ${state.compras === 1 ? 'compra' : 'compras'} contra **${state.vendas}** ${state.vendas === 1 ? 'venda' : 'vendas'}.`,
      ].join('\n')
    : 'Nenhuma ordem de visitante ainda. A primeira vela cheia do gráfico pode ser a sua.';
  return `${pic('pregao', `Guilherme Jubé Pires, desenvolvedor em Portugal. Gráfico de velas do pregão do perfil, último preço ${brl(state.candles.at(-1).c)}.`, 'width="100%"')}

**Mova este gráfico.** Escolha um lado, confirme a issue e a sua vela entra no meu perfil em cerca de um minuto.

<a href="${link('compra')}">${pic('comprar', 'Comprar', 'height="44"')}</a> <a href="${link('venda')}">${pic('vender', 'Vender', 'height="44"')}</a>

${orders}`;
}

function render(state) {
  for (const theme of ['dark', 'light']) {
    writeFileSync(at(`assets/pregao-${theme}.svg`), chart(state, theme));
    writeFileSync(at(`assets/comprar-${theme}.svg`), button('Comprar', theme, 'compra'));
    writeFileSync(at(`assets/vender-${theme}.svg`), button('Vender', theme, 'venda'));
  }
  const readme = readFileSync(at('README.md'), 'utf8');
  const re = /(<!-- pregao:inicio -->)[\s\S]*?(<!-- pregao:fim -->)/;
  if (!re.test(readme)) throw new Error('Marcadores do pregão não encontrados no README');
  writeFileSync(at('README.md'), readme.replace(re, (_, a, b) => `${a}\n\n${block(state)}\n\n${b}`));
  writeFileSync(STATE, JSON.stringify(state, null, 1) + '\n');
}

async function api(path, init = {}) {
  const base = process.env.GITHUB_API_URL ?? 'https://api.github.com';
  const res = await fetch(`${base}/repos/${REPO}${path}`, {
    ...init,
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
  });
  if (!res.ok) throw new Error(`GitHub ${init.method ?? 'GET'} ${path}: ${res.status}`);
  return res.json();
}

const load = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : opening());
const command = process.argv[2];

if (command === 'desenhar') {
  render(load());
} else if (command === 'executar') {
  const state = load();
  const open = (await api('/issues?state=open&sort=created&direction=asc&per_page=100'))
    .filter((i) => !i.pull_request && parseSide(i.title))
    .slice(0, MAX_PER_RUN);
  const done = open.map((i) => execute(state, i)).filter(Boolean);
  if (done.length) render(state);
  // inclui as que ficaram abertas por uma falha anterior ao fechar
  writeFileSync(PENDING, JSON.stringify(open.map((i) => ({ n: i.number, order: done.find((d) => d.n === i.number) ?? null }))));
  console.log(`${done.length} ordem(ns) executada(s)`);
} else if (command === 'fechar') {
  if (existsSync(PENDING)) {
    for (const { n, order } of JSON.parse(readFileSync(PENDING, 'utf8'))) {
      if (order) {
        const body = `${order.side === 'compra' ? 'Compra' : 'Venda'} executada a **${brl(order.price)}**. A sua vela já está no gráfico: https://github.com/${REPO.split('/')[0]}`;
        await api(`/issues/${n}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
      }
      await api(`/issues/${n}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed', state_reason: 'completed' }) });
    }
    rmSync(PENDING);
  }
} else {
  console.error('Uso: node scripts/pregao.mjs <executar|fechar|desenhar>');
  process.exit(1);
}
