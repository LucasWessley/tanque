'use strict';
const C = Calc, KEY = 'tanque.v1', $ = s => document.querySelector(s);
const TYPES = { gasolina: 'Gasolina', etanol: 'Etanol', diesel: 'Diesel', misto: 'Misto' };
const PRESETS = [['Óleo e filtro', 10000, 12], ['Filtro de ar', 15000, 12], ['Filtro de cabine', 15000, 12],
  ['Filtro de combustível', 20000, 24], ['Rodízio de pneus', 10000, 0], ['Alinhamento e balanceamento', 10000, 12],
  ['Pastilhas de freio', 30000, 0], ['Fluido de freio', 0, 24], ['Velas', 40000, 0], ['Correia dentada', 60000, 48],
  ['Líquido de arrefecimento', 0, 24], ['Bateria', 0, 36]];

/* ---------- estado ---------- */
let db = load(), tab = 'home', pick = null;
function load() {
  const raw = localStorage.getItem(KEY);
  if (raw) try { return check(JSON.parse(raw)); } catch { localStorage.setItem(KEY + '.corrompido', raw); }
  return { v: 1, active: null, vehicles: [], backupAt: null };
}
/* Valida e normaliza dados vindos do armazenamento ou de um backup. */
function check(d) {
  if (!d || d.v !== 1 || !Array.isArray(d.vehicles)) throw Error('formato');
  const n = x => { if (typeof x !== 'number' || !isFinite(x) || x < 0) throw Error('numero'); return x; };
  const dt = x => { if (!/^\d{4}-\d\d-\d\d$/.test(x)) throw Error('data'); return x; };
  const s = x => String(x ?? '');
  const pos = x => { if (n(x) === 0) throw Error('zero'); return x; };
  const vehicles = d.vehicles.map(v => ({
    id: s(v.id), name: s(v.name), km0: n(v.km0), date0: dt(v.date0),
    fuels: v.fuels.map(f => ({ id: s(f.id), date: dt(f.date), km: n(f.km), liters: pos(f.liters), price: n(f.price), total: n(f.total),
      type: ['gasolina', 'etanol', 'diesel'].includes(f.type) ? f.type : 'gasolina', full: !!f.full, gap: !!f.gap })),
    odo: v.odo.map(o => ({ id: s(o.id), date: dt(o.date), km: n(o.km) })),
    items: v.items.map(i => ({ id: s(i.id), name: s(i.name), km: n(i.km), months: n(i.months), lastKm: n(i.lastKm), lastDate: dt(i.lastDate) })),
    services: v.services.map(x => ({ id: s(x.id), itemId: s(x.itemId), name: s(x.name), date: dt(x.date), km: n(x.km), cost: n(x.cost), note: s(x.note) }))
  }));
  const active = vehicles.some(v => v.id === d.active) ? d.active : vehicles[0]?.id ?? null;
  return { v: 1, active, vehicles, backupAt: d.backupAt ? dt(d.backupAt) : null };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
  catch { alert('Não foi possível gravar no aparelho. Libere espaço e tente de novo.'); return false; }
}
const car = () => db.vehicles.find(v => v.id === db.active);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => C.iso(new Date());

/* ---------- formatação ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = (x, d = 0, max = d) => x.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: max });
const brl = x => x.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dm = s => C.toDate(s).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', ...(s.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }) }).replace(/ de /g, ' ').replace('.', '');
const raw = (x, d) => x == null ? '' : nf(x, 0, d).replace(/\./g, '');
const plural = (n, a, b) => `${nf(n)} ${n === 1 ? a : b}`;

/* ---------- telas ---------- */
const ICON = {
  home: '<path d="M4 17a9 9 0 1 1 16 0M12 14l4-5"/><circle cx="12" cy="14.5" r="1.4"/>',
  care: '<path d="M12 3c4 5 6 7.7 6 11a6 6 0 0 1-12 0c0-3.3 2-6 6-11zM9.5 14.5a2.6 2.6 0 0 0 2.5 2.6"/>',
  log: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>'
};
const TABS = { home: 'Início', care: 'Manutenção', log: 'Histórico', calc: 'Calcular' };

function render() {
  const v = car();
  $('#top').innerHTML = `<h1>${esc(v ? v.name : 'Tanque')}</h1>${v ? '<button data-do="settings">Ajustes</button>' : ''}`;
  $('#tabs').innerHTML = v ? Object.entries(TABS).map(([k, t]) =>
    `<button data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${t}</button>`).join('') : '';
  $('#view').innerHTML = v ? { home, care, log, calc }[tab](v) : welcome();
  if (tab === 'calc' && v) runCalc();
}
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
const installNote = () => isIOS && !standalone ? `<div class="note"><b>${car() ? 'Você está usando pelo Safari.' : 'Instale antes de cadastrar.'}</b> Toque em Compartilhar e em “Adicionar à Tela de Início”. Os dados do app instalado ficam separados dos do Safari${car() ? '; para levá-los, faça um backup em Ajustes e restaure no app' : ''}.</div>` : '';

function welcome() {
  return `${installNote()}<div class="card"><p class="big">Cadastre seu veículo</p>
  <p class="mut" style="margin:8px 0 18px">Tudo fica gravado só neste aparelho e funciona sem internet.</p>${vehicleForm()}</div>
  <div class="card"><h2>Já usava o Tanque?</h2><p class="mut sm" style="margin:4px 0 12px">Recupere tudo pelo arquivo de backup, sem cadastrar de novo.</p><button class="btn alt" data-do="restore">Restaurar backup</button></div>`;
}
function vehicleForm() {
  return `<form data-form="vehicle">
  ${field('name', 'Nome do veículo', '', 'autocomplete="off" maxlength="40" placeholder="Ex.: Onix"')}
  ${kmField('km', 'Km atual', null)}
  <h2>Óleo do motor</h2><div class="grid">${kmField('oilKm', 'Km da última troca', null)}${dateField('oilDate', 'Data da troca', today())}</div>
  <div class="grid">${kmField('every', 'Trocar a cada (km)', 10000)}${kmField('months', 'Ou a cada (meses)', 12)}</div>
  <p class="mut sm">Use o intervalo do manual do veículo. Uso severo (trajetos curtos, trânsito, poeira) costuma reduzi-lo.</p>
  <p class="err" role="alert"></p><button class="btn">Salvar veículo</button></form>`;
}

function odometer(km) {
  return `<button class="odo" data-do="odo" aria-label="Hodômetro ${km} km. Atualizar">${String(km).padStart(6, '0').split('').map(d => `<i>${d}</i>`).join('')}<span>km</span></button>`;
}
function home(v) {
  const segs = C.segments(v.fuels), avg = C.average(segs), last = segs.at(-1), cpk = C.costPerKm(segs), t = today();
  const sp = C.spentIn(v, t.slice(0, 7));
  const alerts = v.items.map(i => ({ i, s: C.itemStatus(v, i, t) }));
  const oil = alerts.find(a => /óleo|oleo/i.test(a.i.name));
  const rest = alerts.filter(a => a !== oil && a.s.level !== 'ok');
  const needBackup = v.fuels.length + v.services.length >= 5 && (!db.backupAt || C.daysBetween(db.backupAt, t) >= 60);
  const hint = !v.fuels.length ? 'Registre um abastecimento com tanque cheio para começar.'
    : v.fuels.some(f => f.full) ? 'A média aparece no próximo abastecimento com tanque cheio.' : 'Falta um abastecimento com tanque cheio para começar a medir.';
  return `${installNote()}
  <div class="card"><p class="mut">Média geral</p>
    <p class="hero num" style="margin:6px 0 10px">${avg ? nf(avg, 1) : '–'}<small>km/l</small></p>
    <p class="${last ? '' : 'mut'}">${last ? `Último tanque: <b class="num">${nf(last.kml, 1)} km/l</b>${segs.length > 1 ? ` <span class="mut">(${last.kml >= avg ? '+' : '−'}${nf(Math.abs(last.kml / avg - 1) * 100)}% da média)</span>` : ''}` : hint}</p>
    <div class="row" style="margin-top:14px">${odometer(C.currentKm(v))}<button class="link" data-do="odo">Atualizar</button></div></div>
  <button class="btn" data-do="fuel">Registrar abastecimento</button>
  <button class="btn alt mic" data-do="speak"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>Falar abastecimento</button>
  ${oil ? itemCard(oil.i, oil.s) : ''}${rest.map(a => itemCard(a.i, a.s)).join('')}
  <div class="grid"><div class="card stat"><span class="mut sm">Combustível por km</span><b class="num">${cpk ? brl(cpk) : '–'}</b></div>
  <div class="card stat"><span class="mut sm">Gasto no mês</span><b class="num">${brl(sp.fuel + sp.service)}</b></div></div>
  ${segs.length > 1 ? chart(segs.slice(-12), avg) : ''}
  ${needBackup ? `<div class="note">${db.backupAt ? `Último backup em ${dm(db.backupAt)}.` : 'Você ainda não fez backup.'} Se o app for apagado, os dados vão junto. <button class="link" data-do="backup">Fazer backup</button></div>` : ''}
  <button class="btn alt" data-do="restore">Restaurar backup</button>`;
}

function itemCard(i, s) {
  const late = s.level === 'late', bits = [];
  if (s.kmLeft !== null) bits.push(s.kmLeft > 0 ? `faltam ${nf(s.kmLeft)} km` : `passou ${nf(-s.kmLeft)} km`);
  if (s.daysLeft !== null) bits.push(s.daysLeft > 0 ? `${s.kmLeft === null ? 'faltam ' : ''}${plural(s.daysLeft, 'dia', 'dias')}` : s.daysLeft === 0 ? 'vence hoje' : `venceu há ${plural(-s.daysLeft, 'dia', 'dias')}`);
  const main = late && s.kmLeft > 0 ? bits[1] : bits[0], other = bits.filter(b => b !== main);
  const due = [s.dueKm !== null ? `aos ${nf(s.dueKm)} km` : '', s.dueDate && !late ? `${s.estimated ? 'previsão' : 'até'} ${dm(s.dueDate)}` : ''].filter(Boolean).join(', ');
  return `<div class="card ${s.level}"><div class="row"><h2>${esc(i.name)}</h2><span class="tag">${{ ok: 'Em dia', soon: 'Está perto', late: 'Vencido' }[s.level]}</span></div>
  <p class="big num" style="margin-top:8px">${main[0].toUpperCase() + main.slice(1)}</p>
  <div class="bar"><i style="width:${(s.used * 100).toFixed(1)}%"></i></div>
  <p class="mut sm">Próxima ${due}${other.length ? ` (${other.map(o => /^\d/.test(o) ? 'limite em ' + o : o).join(', ')})` : ''}</p>
  <div class="row" style="margin-top:6px"><button class="link" data-do="service" data-id="${esc(i.id)}">Registrar serviço</button><button class="link" data-do="item" data-id="${esc(i.id)}">Editar</button></div></div>`;
}

function care(v) {
  const t = today(), rank = { late: 0, soon: 1, ok: 2 };
  const all = v.items.map(i => ({ i, s: C.itemStatus(v, i, t) })).sort((a, b) => rank[a.s.level] - rank[b.s.level] || b.s.used - a.s.used);
  return `${all.map(a => itemCard(a.i, a.s)).join('') || '<p class="card mut">Nenhum item acompanhado.</p>'}
  <button class="btn alt" data-do="item">Acompanhar outro item</button><button class="btn alt" data-do="service">Registrar serviço avulso</button>`;
}

function log(v) {
  const seg = Object.fromEntries(C.segments(v.fuels).map(s => [s.id, s]));
  const all = [...v.fuels.map(x => ({ ...x, k: 'fuel' })), ...v.services.map(x => ({ ...x, k: 'service' })), ...v.odo.map(x => ({ ...x, k: 'odo' }))]
    .sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : b.km - a.km);
  if (!all.length) return '<p class="card mut">Seus abastecimentos e serviços aparecem aqui.</p>';
  const months = {};
  all.forEach(x => (months[x.date.slice(0, 7)] ??= []).push(x));
  return Object.entries(months).map(([m, xs]) => {
    const sp = C.spentIn(v, m), name = C.toDate(m + '-01').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return `<div class="row" style="margin-top:6px"><h2>${name[0].toUpperCase() + name.slice(1)}</h2><span class="mut num">${brl(sp.fuel + sp.service)}</span></div>
    <div class="card list">${xs.map(x => {
      const title = x.k === 'fuel' ? TYPES[x.type] : x.k === 'service' ? esc(x.name) : 'Leitura do hodômetro';
      const det = x.k === 'fuel' ? `, ${nf(x.liters, 0, 2)} L${x.full ? '' : ' (parcial)'}` : '';
      const r2 = seg[x.id] ? `${nf(seg[x.id].kml, 1)} km/l` : '';
      return `<button class="row" data-do="${x.k}" data-edit="${esc(x.id)}"><span><b>${title}</b><br><span class="mut sm num">${dm(x.date)}, ${nf(x.km)} km${det}</span></span>
      <span class="r num">${x.k === 'odo' ? '' : brl(x.k === 'fuel' ? x.total : x.cost)}<br><span class="sm mut">${r2}</span></span></button>`;
    }).join('')}</div>`;
  }).join('');
}

/* Consumo por tanque: uma série; toque seleciona o ponto. O Histórico traz a mesma informação em lista. */
let plot = null;
function chart(segs, avg) {
  const W = 340, H = 150, L = 30, R = 10, T = 10, B = 24, vs = segs.map(s => s.kml);
  let lo = Math.floor(Math.min(...vs) - .5), hi = Math.ceil(Math.max(...vs) + .5); lo = Math.max(0, lo);
  const x = i => L + i * (W - L - R) / (segs.length - 1), y = k => T + (hi - k) * (H - T - B) / (hi - lo);
  const sel = pick === null || pick >= segs.length ? segs.length - 1 : pick, s = segs[sel];
  plot = { n: segs.length, W, L, R };
  const grid = [lo, (lo + hi) / 2, hi].map(k => `<line x1="${L}" x2="${W - R}" y1="${y(k)}" y2="${y(k)}" stroke="var(--line)"/><text x="${L - 7}" y="${y(k) + 4}" text-anchor="end">${nf(k, 0, 1)}</text>`).join('');
  return `<div class="card" id="chart"><div class="row"><h2>Consumo por tanque</h2><span class="mut sm">km/l</span></div>
  <p class="sm num" style="margin-top:4px" aria-live="polite"><b>${nf(s.kml, 1)} km/l</b> <span class="mut">em ${dm(s.date)}, ${TYPES[s.type].toLowerCase()}, ${nf(s.km)} km</span></p>
  <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Consumo dos últimos ${segs.length} tanques, média ${nf(avg, 1)} km/l">${grid}
  <line x1="${x(sel)}" x2="${x(sel)}" y1="${T}" y2="${H - B}" stroke="var(--mut)" stroke-width="1"/>
  <polyline points="${segs.map((s, i) => `${x(i)},${y(s.kml)}`).join(' ')}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  ${segs.map((s, i) => `<circle cx="${x(i)}" cy="${y(s.kml)}" r="${i === sel ? 6 : 4}" fill="var(--acc)" stroke="var(--card)" stroke-width="2"/>`).join('')}
  <text x="${L}" y="${H - 4}">${dm(segs[0].date)}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${dm(segs.at(-1).date)}</text></svg></div>`;
}

function realByType(v) {
  const segs = C.segments(v.fuels), a = t => C.average(segs.filter(s => s.type === t));
  return { e: a('etanol'), g: a('gasolina'), all: C.average(segs) };
}
const lastPrice = (v, t) => [...v.fuels].sort(C.byKm).filter(f => !t || f.type === t).at(-1)?.price;
function calc(v) {
  const r = realByType(v);
  return `<div class="card"><h2>Etanol ou gasolina?</h2><form data-form="none" id="flex" style="margin-top:12px"><div class="grid">
  ${decField('eth', 'Etanol (R$/L)', lastPrice(v, 'etanol'), 3)}${decField('gas', 'Gasolina (R$/L)', lastPrice(v, 'gasolina'), 3)}</div></form><div id="flexOut" style="margin-top:14px" aria-live="polite"></div></div>
  <div class="card"><h2>Custo de uma viagem</h2><form data-form="none" id="trip" style="margin-top:12px">
  ${kmField('dist', 'Distância total (km)', null)}<div class="grid">${decField('kml', 'Consumo (km/l)', r.all, 1)}${decField('price', 'Preço do litro (R$)', lastPrice(v), 3)}</div>
  </form><div id="tripOut" style="margin-top:14px" aria-live="polite"></div></div>`;
}
function runCalc() {
  const F = id => Object.fromEntries(new FormData($(id))), a = F('#flex'), b = F('#trip'), r = realByType(car());
  const e = C.num(a.eth), g = C.num(a.gas);
  if (e > 0 && g > 0) {
    const x = C.flex(e, g, r.e, r.g);
    $('#flexOut').innerHTML = `<p class="big">Abasteça com ${x.best}</p><p class="mut sm" style="margin-top:6px">O etanol custa ${nf(x.ratio * 100)}% da gasolina e compensa abaixo de ${nf(x.limit * 100)}%, ou ${brl(x.breakEven)} o litro. ${x.real ? 'Limite calculado com as médias reais do seu veículo.' : 'Limite padrão de 70%. Com médias medidas em cada combustível, passa a usar as suas.'}</p>`;
  } else $('#flexOut').innerHTML = '<p class="mut sm">Informe os dois preços.</p>';
  const d = C.int(b.dist), k = C.num(b.kml), p = C.num(b.price);
  $('#tripOut').innerHTML = d > 0 && k > 0 && p > 0
    ? `<p class="big num">${brl(d / k * p)}</p><p class="mut sm" style="margin-top:6px">${nf(d / k, 1)} litros para ${nf(d)} km, sem pedágio.</p>`
    : '<p class="mut sm">Informe distância, consumo e preço.</p>';
}

/* ---------- formulários ---------- */
const field = (n, l, v, at = '') => `<label class="f">${l}<input name="${n}" value="${esc(v)}" ${at}></label>`;
const kmField = (n, l, v) => field(n, l, v ?? '', 'inputmode="numeric" autocomplete="off" maxlength="9"');
const decField = (n, l, v, d) => field(n, l, raw(v, d), 'inputmode="decimal" autocomplete="off" maxlength="10"');
const dateField = (n, l, v) => field(n, l, v, `type="date" max="${today()}" required`);
function sheet(title, body) {
  const d = $('#sheet');
  d.innerHTML = `<div class="row head"><h2>${title}</h2><button class="link" data-do="close">Fechar</button></div>${body}`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
const foot = (label, edit) => `<p class="err" role="alert"></p><button class="btn">${label}</button>${edit ? '<button type="button" class="btn del" data-do="remove">Excluir</button>' : ''}`;
const hid = id => `<input type="hidden" name="id" value="${esc(id || '')}">`;
const near = v => `<span class="mut sm">Última leitura: ${nf(C.currentKm(v))} km</span>`;

let calcOrder = [];
const SHEETS = {
  /* O ditado é o do teclado do iOS: o reconhecimento de voz do navegador não é confiável em app instalado. */
  speak(v, el) {
    SHEETS.fuel(v, el);
    $('#sheet h2').textContent = 'Falar abastecimento';
    $('#sheet form').insertAdjacentHTML('afterbegin', `<label class="f">Toque no microfone do teclado e fale<textarea name="say" id="say" rows="3" placeholder="Ex.: abasteci 200 litros de diesel, paguei 6,19 por litro, o veículo está com 45.230 km, não completei"></textarea></label><p class="heard" id="heard" aria-live="polite">Os campos abaixo se preenchem enquanto você fala.</p>`);
    $('#say').focus();
  },
  fuel(v, el) {
    const f = v.fuels.find(x => x.id === el.dataset.edit), type = f?.type || [...v.fuels].sort(C.byKm).at(-1)?.type || 'gasolina';
    calcOrder = f ? ['liters', 'price'] : [];
    sheet(f ? 'Editar abastecimento' : 'Abastecimento', `<form data-form="fuel">${hid(f?.id)}
    <div class="grid">${dateField('date', 'Data', f?.date || today())}${kmField('km', 'Km no hodômetro', f?.km)}</div>${near(v)}
    <div class="seg" role="radiogroup" aria-label="Combustível">${['gasolina', 'etanol', 'diesel'].map(t => `<label><input type="radio" name="type" value="${t}" ${t === type ? 'checked' : ''}>${TYPES[t]}</label>`).join('')}</div>
    <div class="three">${decField('total', 'Total (R$)', f?.total, 2)}${decField('price', 'R$ por litro', f?.price, 3)}${decField('liters', 'Litros', f?.liters, 3)}</div>
    <p class="mut sm">Preencha dois; o terceiro é calculado.</p>
    <label class="chk"><input type="checkbox" name="full" ${!f || f.full ? 'checked' : ''}><span>Completei o tanque</span></label>
    <label class="chk"><input type="checkbox" name="gap" ${f?.gap ? 'checked' : ''}><span>Deixei de registrar algum abastecimento antes deste</span></label>
    ${foot('Salvar abastecimento', f)}</form>`);
  },
  odo(v, el) {
    const o = v.odo.find(x => x.id === el.dataset.edit);
    sheet(o ? 'Editar leitura' : 'Atualizar km', `<form data-form="odo">${hid(o?.id)}<div class="grid">${dateField('date', 'Data', o?.date || today())}${kmField('km', 'Km no hodômetro', o?.km)}</div>${near(v)}${foot('Salvar km', o)}</form>`);
  },
  service(v, el) {
    const s = v.services.find(x => x.id === el.dataset.edit), it = v.items.find(i => i.id === (s?.itemId || el.dataset.id));
    sheet(s ? 'Editar serviço' : 'Registrar serviço', `<form data-form="service">${hid(s?.id)}<input type="hidden" name="itemId" value="${esc(it?.id || '')}">
    ${field('name', 'Serviço', s?.name || it?.name || '', 'maxlength="60" autocomplete="off"')}
    <div class="grid">${dateField('date', 'Data', s?.date || today())}${kmField('km', 'Km no hodômetro', s?.km ?? C.currentKm(v))}</div>
    ${decField('cost', 'Valor pago (R$)', s?.cost || null, 2)}${field('note', 'Observação', s?.note || '', 'maxlength="120" autocomplete="off" placeholder="Ex.: 5W30 sintético"')}${foot('Salvar serviço', s)}</form>`);
  },
  item(v, el) {
    const i = v.items.find(x => x.id === el.dataset.id);
    sheet(i ? 'Editar item' : 'Acompanhar item', `<form data-form="item">${hid(i?.id)}
    ${i ? '' : `<label class="f">Sugestões<select id="preset"><option value="">Escolher…</option>${PRESETS.map((p, n) => `<option value="${n}">${p[0]}</option>`).join('')}</select></label>`}
    ${field('name', 'Nome', i?.name || '', 'maxlength="60" autocomplete="off"')}
    <div class="grid">${kmField('km', 'A cada (km)', i?.km || '')}${kmField('months', 'A cada (meses)', i?.months || '')}</div>
    <p class="mut sm">Preencha um ou os dois; vale o que vencer primeiro. As sugestões são genéricas: confirme no manual.</p>
    <div class="grid">${kmField('lastKm', 'Km da última vez', i ? i.lastKm : C.currentKm(v))}${dateField('lastDate', 'Data da última vez', i?.lastDate || today())}</div>
    ${i && v.services.some(s => s.itemId === i.id) ? '<p class="mut sm">Este item já tem serviços registrados; a contagem usa o mais recente deles.</p>' : ''}${foot('Salvar item', i)}</form>`);
  },
  settings(v) {
    sheet('Ajustes', `<form data-form="rename">${field('name', 'Nome do veículo', v.name, 'maxlength="40" autocomplete="off"')}<p class="err" role="alert"></p><button class="btn alt">Salvar nome</button></form>
    ${db.vehicles.length > 1 ? `<h2 style="margin-top:22px">Trocar de veículo</h2>${db.vehicles.map(x => `<button class="btn alt" style="margin-top:8px" data-do="switch" data-id="${esc(x.id)}">${esc(x.name)}${x.id === v.id ? ' (atual)' : ''}</button>`).join('')}` : ''}
    <button class="btn alt" style="margin-top:8px" data-do="addcar">Adicionar veículo</button>
    <h2 style="margin:22px 0 10px">Tema</h2><div class="seg" role="radiogroup" aria-label="Tema">${[['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']].map(([k, t]) => `<label><input type="radio" name="tema" value="${k}" ${k === Tema.get() ? 'checked' : ''}>${t}</label>`).join('')}</div>
    <p class="mut sm" style="margin-top:6px">Automático acompanha o tema do iPhone.</p>
    <h2 style="margin-top:22px">Seus dados</h2><p class="mut sm" style="margin:4px 0 10px">${db.backupAt ? `Último backup em ${dm(db.backupAt)}.` : 'Nenhum backup feito.'} Salve o arquivo em Arquivos ou no iCloud Drive.</p>
    <div style="display:grid;gap:8px"><button class="btn" data-do="backup">Fazer backup</button><button class="btn alt" data-do="restore">Restaurar backup</button><button class="btn alt" data-do="csv">Exportar planilha (CSV)</button>
    <button class="btn del" data-do="delcar">Excluir este veículo</button></div>`);
  },
  addcar() { sheet('Novo veículo', vehicleForm()); }
};

const LISTS = { fuel: 'fuels', odo: 'odo', service: 'services', item: 'items' };
function put(v, kind, o) {
  const list = v[LISTS[kind]], i = list.findIndex(x => x.id === o.id);
  if (i >= 0) list[i] = o; else list.push({ ...o, id: uid() });
}
/* Cada validador devolve texto de erro, ou undefined após aplicar a mudança. */
const FORMS = {
  vehicle(d) {
    const km = C.int(d.km), every = C.int(d.every) || 0, months = C.int(d.months) || 0, oilKm = C.int(d.oilKm);
    if (!d.name.trim()) return 'Informe o nome do veículo.';
    if (isNaN(km)) return 'Informe o km atual.';
    if (isNaN(oilKm)) return 'Informe o km da última troca de óleo. Se não souber, use o km atual.';
    if (oilKm > km) return 'O km da última troca não pode ser maior que o km atual.';
    if (!every && !months) return 'Informe o intervalo da troca em km, em meses ou nos dois.';
    if (!d.oilDate || d.oilDate > today()) return 'Informe uma data de troca válida.';
    const v = { id: uid(), name: d.name.trim(), km0: km, date0: today(), fuels: [], odo: [], services: [],
      items: [{ id: uid(), name: 'Óleo e filtro', km: every, months, lastKm: oilKm, lastDate: d.oilDate }] };
    db.vehicles.push(v); db.active = v.id; tab = 'home'; pick = null;
    navigator.storage?.persist?.().catch(() => {});
  },
  rename(d, v) { if (!d.name.trim()) return 'Informe o nome.'; v.name = d.name.trim(); },
  fuel(d, v) {
    const e = when(d); if (e) return e;
    const total = C.num(d.total), price = C.num(d.price), liters = C.num(d.liters);
    if (!(liters > 0 && price > 0 && total > 0)) return 'Preencha pelo menos dois: total, preço por litro e litros.';
    if (Math.abs(liters * price - total) > Math.max(.1, total * .01)) return 'Total, preço e litros não batem. Confira os valores.';
    const km = C.int(d.km); if (!coherent(v, d, km)) return 'Confira o km e a data.';
    put(v, 'fuel', { id: d.id, date: d.date, km, liters, price, total, type: d.type, full: !!d.full, gap: !!d.gap }); pick = null;
  },
  odo(d, v) {
    const e = when(d); if (e) return e;
    const km = C.int(d.km); if (!coherent(v, d, km)) return 'Confira o km e a data.';
    put(v, 'odo', { id: d.id, date: d.date, km });
  },
  service(d, v) {
    if (!d.name.trim()) return 'Informe o serviço.';
    const e = when(d); if (e) return e;
    const km = C.int(d.km); if (!coherent(v, d, km)) return 'Confira o km e a data.';
    put(v, 'service', { id: d.id, itemId: d.itemId, name: d.name.trim(), date: d.date, km, cost: C.num(d.cost) || 0, note: d.note.trim() });
  },
  item(d, v) {
    const km = C.int(d.km) || 0, months = C.int(d.months) || 0, lastKm = C.int(d.lastKm);
    if (!d.name.trim()) return 'Informe o nome do item.';
    if (!km && !months) return 'Informe o intervalo em km, em meses ou nos dois.';
    if (isNaN(lastKm)) return 'Informe o km da última vez.';
    if (lastKm > C.currentKm(v)) return 'O km da última vez não pode ser maior que o km atual.';
    if (!d.lastDate || d.lastDate > today()) return 'Informe uma data válida.';
    put(v, 'item', { id: d.id, name: d.name.trim(), km, months, lastKm, lastDate: d.lastDate });
  }
};
const when = d => !d.date || d.date > today() ? 'Informe uma data que não seja futura.' : isNaN(C.int(d.km)) ? 'Informe o km do hodômetro.' : '';
function coherent(v, d, km) {
  const c = C.conflict(v, d.date, km, d.id);
  if (c) return confirm(`${nf(km)} km em ${dm(d.date)} não combina com a leitura de ${nf(c.km)} km em ${dm(c.date)}. Salvar mesmo assim?`);
  const jump = km - C.currentKm(v);
  return jump <= 5000 || confirm(`São ${nf(jump)} km a mais que a última leitura. O valor está certo?`);
}

/* Repreenche o formulário a cada trecho ditado, partindo sempre dos valores iniciais. */
function hear(f) {
  const text = f.elements.say.value, r = Voz.parse(text, today()), el = f.elements, dec = { total: 2, price: 3, liters: 3 };
  for (const k of ['date', 'km', 'total', 'price', 'liters']) el[k].value = el[k].defaultValue;
  for (const x of [el.full, ...el.type]) x.checked = x.defaultChecked;
  const known = Object.keys(dec).filter(k => r[k]);
  if (known.length === 2) {
    const k = Object.keys(dec).find(k => !r[k]);
    r[k] = k === 'total' ? r.liters * r.price : k === 'price' ? r.total / r.liters : r.total / r.price;
  }
  calcOrder = known.slice(-2);
  for (const k in dec) if (r[k]) el[k].value = raw(r[k], dec[k]);
  if (r.km) el.km.value = r.km;
  if (r.date) el.date.value = r.date;
  if (r.type) el.type.value = r.type;
  if (r.full !== undefined) el.full.checked = r.full;
  const got = [r.liters && `${nf(r.liters, 0, 2)} L`, r.price && `R$ ${nf(r.price, 2, 3)} por litro`, r.total && `total ${brl(r.total)}`, r.km && `${nf(r.km)} km`,
    TYPES[el.type.value].toLowerCase(), el.full.checked ? 'tanque completo' : 'parcial', r.date && dm(r.date)].filter(Boolean);
  const miss = [known.length < 2 && 'dois valores entre litros, preço e total', !r.km && 'o km'].filter(Boolean);
  $('#heard').innerHTML = !text.trim() ? 'Os campos abaixo se preenchem enquanto você fala.'
    : `<b>Entendi:</b> ${got.join(', ')}.${miss.length ? `<br><b>Falta:</b> ${miss.join(' e ')}.` : ' Confira e salve.'}`;
}

/* ---------- backup ---------- */
async function send(name, type, text) {
  const file = new File([text], name, { type });
  if (isIOS && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  return true;
}
function csv(v) {
  const seg = Object.fromEntries(C.segments(v.fuels).map(s => [s.id, s.kml])), n = (x, d) => raw(x, d);
  /* aspas dobradas e prefixo para o texto não virar fórmula na planilha */
  const q = s => `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"`;
  const rows = [...v.fuels.map(f => [f.date, 'Abastecimento', TYPES[f.type], f.km, n(f.liters, 3), n(f.price, 3), n(f.total, 2), f.full ? 'sim' : 'não', seg[f.id] ? n(seg[f.id], 2) : '', '']),
    ...v.services.map(s => [s.date, 'Serviço', q(s.name), s.km, '', '', n(s.cost, 2), '', '', q(s.note)])].sort((a, b) => a[0] < b[0] ? -1 : 1);
  return '\ufeff' + [['Data', 'Tipo', 'Descrição', 'Km', 'Litros', 'Preço por litro', 'Valor', 'Tanque cheio', 'Km/l', 'Observação'], ...rows].map(r => r.join(';')).join('\r\n');
}
const ACTIONS = {
  close() { $('#sheet').close(); },
  switch(v, el) { db.active = el.dataset.id; pick = null; save(); $('#sheet').close(); render(); },
  remove() {
    const f = $('#sheet form'), kind = f.dataset.form, id = f.elements.id.value, v = car();
    if (!confirm(kind === 'item' ? 'Parar de acompanhar este item? Os serviços já registrados continuam no histórico.' : 'Excluir este registro?')) return;
    v[LISTS[kind]] = v[LISTS[kind]].filter(x => x.id !== id); pick = null;
    save(); $('#sheet').close(); render(); toast('Excluído');
  },
  delcar(v) {
    if (!confirm(`Excluir ${v.name} e todo o histórico dele? Isso não pode ser desfeito.`)) return;
    db.vehicles = db.vehicles.filter(x => x !== v); db.active = db.vehicles[0]?.id ?? null; tab = 'home';
    save(); $('#sheet').close(); render();
  },
  async backup() {
    if (!await send(`tanque-backup-${today()}.json`, 'application/json', JSON.stringify({ ...db, backupAt: today() }))) return;
    db.backupAt = today(); save(); $('#sheet').close(); render(); toast('Backup gerado');
  },
  async csv(v) { if (await send(`tanque-${today()}.csv`, 'text/csv', csv(v))) toast('Planilha gerada'); },
  restore() { $('#file').click(); }
};
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let d; try { d = check(JSON.parse(await f.text())); } catch { return alert('Este arquivo não é um backup válido do Tanque. Nada foi alterado.'); }
  if (db.vehicles.length && !confirm(`Substituir os dados atuais pelo backup (${plural(d.vehicles.length, 'veículo', 'veículos')})?`)) return;
  const old = db; db = d; if (!save()) { db = old; return; }
  tab = 'home'; pick = null; if ($('#sheet').open) $('#sheet').close(); render(); toast('Backup restaurado');
};

/* ---------- eventos ---------- */
let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]');
  if (t) { tab = t.dataset.tab; render(); scrollTo(0, 0); return; }
  const b = e.target.closest('[data-do]');
  if (b) { (SHEETS[b.dataset.do] || ACTIONS[b.dataset.do])(car(), b); return; }
  const svg = e.target.closest('svg.chart');
  if (svg) {
    const r = svg.getBoundingClientRect(), s = Math.min(r.width / plot.W, r.height / 150), x = (e.clientX - r.left - (r.width - plot.W * s) / 2) / s;
    pick = Math.max(0, Math.min(plot.n - 1, Math.round((x - plot.L) / (plot.W - plot.L - plot.R) * (plot.n - 1))));
    const v = car(), segs = C.segments(v.fuels); $('#chart').outerHTML = chart(segs.slice(-12), C.average(segs));
  }
  if (e.target.id === 'sheet') { const r = e.target.getBoundingClientRect(); if (e.clientY < r.top) e.target.close(); }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, fn = FORMS[f.dataset.form]; if (!fn) return document.activeElement.blur();
  const before = JSON.stringify(db), err = fn(Object.fromEntries(new FormData(f)), car());
  if (err) { const p = f.querySelector('.err'); p.textContent = err; p.scrollIntoView({ block: 'nearest' }); return; }
  if (!save()) { db = JSON.parse(before); return; }
  if ($('#sheet').open) $('#sheet').close();
  render(); toast('Salvo');
});
document.addEventListener('input', e => {
  if (e.target.name === 'tema') return Tema.set(e.target.value);
  const f = e.target.form; if (!f) return;
  if (f.id === 'flex' || f.id === 'trip') return runCalc();
  const n = e.target.name;
  if (n === 'say') return hear(f);
  if (f.dataset.form === 'fuel' && ['total', 'price', 'liters'].includes(n)) {
    calcOrder = [...calcOrder.filter(x => x !== n), n].slice(-2);
    if (calcOrder.length < 2) return;
    const g = k => C.num(f.elements[k].value), out = ['total', 'price', 'liters'].find(k => !calcOrder.includes(k));
    const r = out === 'total' ? g('liters') * g('price') : out === 'price' ? g('total') / g('liters') : g('total') / g('price');
    f.elements[out].value = isFinite(r) && r > 0 ? raw(r, out === 'total' ? 2 : 3) : '';
  }
  if (e.target.id === 'preset' && e.target.value) {
    const p = PRESETS[e.target.value]; f.elements.name.value = p[0]; f.elements.km.value = p[1] || ''; f.elements.months.value = p[2] || '';
  }
});
/* Reaberto em outro dia: recalcula prazos. */
let seen = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && seen !== today()) { seen = today(); render(); } });

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
