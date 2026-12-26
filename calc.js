/* Regras de cálculo, sem DOM: usado pelo app e pelos testes. */
(function (root) {
  const DAY = 864e5;
  const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / DAY);
  const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
  function addMonths(s, n) {
    const d = toDate(s), day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return iso(d);
  }

  /* Número digitado em pt-BR: "1.234,56", "5,89" ou "5.89". */
  function num(v) {
    let s = String(v ?? '').trim().replace(/[^\d.,]/g, '');
    if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    return Number(s);
  }
  /* Dinheiro: sem vírgula, "12.500" é milhar (preço por litro usa num). */
  const money = v => num(/^\s*\d{1,3}(\.\d{3})+\s*$/.test(v) ? String(v).replace(/\./g, '') : v);
  /* Hodômetro: inteiro, aceita ponto de milhar, ignora decimais após vírgula. */
  function int(v) {
    const s = String(v ?? '').split(',')[0].replace(/\D/g, '');
    return s ? Number(s) : NaN;
  }

  const byKm = (a, b) => a.km - b.km || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);

  /* Método tanque cheio a tanque cheio. Parciais somam no trecho;
     "gap" (abastecimento anterior não registrado) descarta o trecho em aberto. */
  function segments(fuels) {
    const out = [];
    let anchor = null, liters = 0, cost = 0, types = [];
    for (const f of [...fuels].sort(byKm)) {
      if (f.gap) anchor = null;
      if (anchor) {
        liters += f.liters; cost += f.total;
        if (f.full && f.km > anchor.km) {
          const km = f.km - anchor.km;
          out.push({ id: f.id, date: f.date, from: anchor.km, km, liters, cost, kml: km / liters,
            type: types.every(t => t === types[0]) ? types[0] : 'misto' });
          anchor = null;
        } else types.push(f.type);
      }
      if (!anchor && f.full) { anchor = f; liters = 0; cost = 0; types = [f.type]; }
    }
    return out;
  }
  function average(segs) {
    const km = segs.reduce((s, x) => s + x.km, 0), l = segs.reduce((s, x) => s + x.liters, 0);
    return l ? km / l : null;
  }
  function costPerKm(segs) {
    const km = segs.reduce((s, x) => s + x.km, 0);
    return km ? segs.reduce((s, x) => s + x.cost, 0) / km : null;
  }

  /* Toda leitura de hodômetro conhecida, inclusive saída e chegada das viagens. */
  const points = v => [{ date: v.date0, km: v.km0 }, ...v.fuels, ...v.odo, ...v.services, ...(v.trips || []).flatMap(t =>
    [{ id: t.id, date: t.date, km: t.km }, ...(t.endKm === null ? [] : [{ id: t.id, date: t.endDate, km: t.endKm }])])];
  const readings = v => points(v)
    .map(r => ({ date: r.date, km: r.km })).sort(byKm);
  const currentKm = v => Math.max(...readings(v).map(r => r.km));

  /* Ritmo de uso: últimos 90 dias de leituras; exige ao menos 7 dias de base. */
  function kmPerDay(v, today) {
    let r = readings(v);
    const from = addDays(today, -90), recent = r.filter(x => x.date >= from);
    if (recent.length > 1 && daysBetween(recent[0].date, recent.at(-1).date) >= 7) r = recent;
    if (r.length < 2) return null;
    const days = daysBetween(r[0].date, r.at(-1).date), km = r.at(-1).km - r[0].km;
    return days >= 7 && km > 0 ? km / days : null;
  }

  /* Leitura incoerente com as vizinhas no tempo. Retorna a leitura em conflito. */
  function conflict(v, date, km, ignoreId) {
    const list = points(v).filter(x => !ignoreId || x.id !== ignoreId);
    return list.find(r => (r.date < date && r.km > km) || (r.date > date && r.km < km)) || null;
  }

  function lastDone(v, item) {
    return v.services.filter(s => s.itemId === item.id).sort(byKm).at(-1) || { km: item.lastKm, date: item.lastDate };
  }
  function itemStatus(v, item, today) {
    const last = lastDone(v, item), cur = currentKm(v), rate = kmPerDay(v, today);
    const r = { last, kmLeft: null, daysLeft: null, dueKm: null, dueDate: null, used: 0, level: 'ok', estimated: false };
    if (item.km) {
      r.dueKm = last.km + item.km; r.kmLeft = r.dueKm - cur;
      r.used = (cur - last.km) / item.km;
      if (rate && r.kmLeft > 0) { r.dueDate = addDays(today, Math.ceil(r.kmLeft / rate)); r.estimated = true; }
    }
    if (item.months) {
      const limit = addMonths(last.date, item.months);
      r.daysLeft = daysBetween(today, limit);
      r.used = Math.max(r.used, daysBetween(last.date, today) / daysBetween(last.date, limit));
      if (!r.dueDate || limit < r.dueDate) { r.dueDate = limit; r.estimated = false; }
    }
    r.used = Math.max(0, Math.min(1, r.used));
    const late = (r.kmLeft !== null && r.kmLeft <= 0) || (r.daysLeft !== null && r.daysLeft <= 0);
    const soon = (r.kmLeft !== null && r.kmLeft <= Math.min(v.kind === 'truck' ? 3000 : 1000, item.km * .1)) || (r.daysLeft !== null && r.daysLeft <= 30);
    r.level = late ? 'late' : soon ? 'soon' : 'ok';
    return r;
  }

  function spentIn(v, ym) {
    const sum = (a, k) => a.filter(x => x.date.startsWith(ym)).reduce((s, x) => s + (x[k] || 0), 0);
    const r = { fuel: sum(v.fuels, 'total'), service: sum(v.services, 'cost'), expense: sum(v.expenses || [], 'value') };
    return { ...r, all: r.fuel + r.service + r.expense, freight: sum(v.trips || [], 'freight') };
  }

  /* Km de um trecho entre tanques cheios que caem dentro da viagem. */
  const overlap = (s, t, end) => Math.max(0, Math.min(s.from + s.km, end) - Math.max(s.from, t.km));

  function tripStats(v, t) {
    const end = t.endKm ?? currentKm(v), km = end - t.km;
    const fuel = v.fuels.filter(f => f.tripId === t.id).reduce((s, f) => s + f.total, 0);
    const expense = v.expenses.filter(x => x.tripId === t.id).reduce((s, x) => s + x.value, 0);
    let covered = 0, liters = 0, approx = false;
    for (const s of segments(v.fuels)) {
      const o = overlap(s, t, end);
      if (!o) continue;
      covered += o; liters += s.liters * o / s.km;
      if (o < s.km * .9) approx = true;
    }
    const left = t.freight - fuel - expense, ok = km > 0 && covered >= km * .7;
    /* saldo anterior já foi receita de outro frete: entra no dinheiro disponível, não no resultado */
    return { km, fuel, expense, spent: fuel + expense, hand: t.balance + t.advance - fuel - expense, left, perKm: km > 0 ? left / km : null,
      kml: ok ? covered / liters : null, approx: approx || covered < km * .9 };
  }

  /* Viagem a que um lançamento pertence: pelo km, se houver; senão pela data. */
  function tripAt(v, date, km) {
    const list = [...v.trips].sort(byKm).reverse();
    return (km > 0 ? list.find(t => km > t.km && km <= (t.endKm ?? Infinity) && date >= t.date) : null)
      || (km > 0 ? null : list.find(t => date >= t.date && (t.endDate === null || date <= t.endDate))) || null;
  }

  /* Média por composição: só entram trechos rodados quase por inteiro (90%) com a mesma carreta e condição. */
  function byTrailer(v) {
    const g = {}, cur = currentKm(v);
    for (const s of segments(v.fuels)) {
      const o = {};
      for (const t of v.trips) { const k = t.trailer + '|' + (t.empty ? 1 : 0); o[k] = (o[k] || 0) + overlap(s, t, t.endKm ?? cur); }
      const k = Object.keys(o).find(k => o[k] >= s.km * .9);
      if (k) (g[k] ??= []).push(s);
    }
    return Object.entries(g).map(([k, segs]) => ({ trailer: k.split('|')[0], empty: k.endsWith('1'), kml: average(segs),
      km: segs.reduce((a, s) => a + s.km, 0), segs })).sort((a, b) => b.km - a.km);
  }

  function freight({ value, loaded, empty, kml, kmlEmpty, price, other }) {
    const liters = loaded / kml + empty / kmlEmpty, diesel = liters * price, cost = diesel + other, km = loaded + empty;
    return { liters, diesel, cost, km, left: value - cost, perKm: (value - cost) / km };
  }

  /* Etanol compensa quando seu preço/km é menor. Sem dados reais usa 70%. */
  function flex(eth, gas, kmlE, kmlG) {
    const real = !!(kmlE && kmlG), limit = real ? kmlE / kmlG : .7, ratio = eth / gas;
    return { best: ratio < limit ? 'etanol' : 'gasolina', ratio, limit, real, breakEven: gas * limit };
  }

  const api = { toDate, iso, daysBetween, addDays, addMonths, num, money, int, byKm, segments, average, costPerKm,
    currentKm, kmPerDay, conflict, lastDone, itemStatus, spentIn, tripStats, tripAt, byTrailer, freight, flex };
  if (typeof module !== 'undefined') module.exports = api; else root.Calc = api;
})(this);
