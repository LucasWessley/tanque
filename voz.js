/* Interpreta um abastecimento ditado em português, sem internet e sem DOM. */
(function (root) {
  const C = root.Calc || require('./calc.js');
  const W = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
    onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
    vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100,
    duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };
  const isInt = t => /^\d{1,3}$/.test(t), val = t => t in W ? W[t] : isInt(t) ? Number(t) : null;

  /* "quarenta e cinco mil e duzentos" -> 45200; "cinco e oitenta e nove" -> 5,89 */
  function digits(text) {
    const tk = text.toLowerCase().replace(/(\d{1,2}):(\d\d)/g, '$1,$2').match(/\d+(?:[.,]\d+)*|[a-zà-ÿ$]+|\S/g) || [], out = [];
    for (let i = 0; i < tk.length;) {
      if (val(tk[i]) === null && tk[i] !== 'mil') { out.push(tk[i++]); continue; }
      const start = i, groups = []; let g = null, comma = 0;
      for (;;) {
        let j = i; const and = tk[j] === 'e';
        if (g && and) j++;
        if (g && !comma && (tk[j] === 'vírgula' || tk[j] === 'virgula') && val(tk[j + 1] ?? '') !== null) { comma = groups.length; g = null; i = j + 1; continue; }
        const t = tk[j];
        if (t === 'mil') {
          if (g && g.mil) break;
          if (g) { g.mil = g.sub; g.sub = 0; } else groups.push(g = { mil: 1, sub: 0 });
        } else {
          const x = t === undefined ? null : val(t);
          if (x === null) break;
          const room = g && x > 0 && (g.sub === 0 ? g.mil > 0
            : (and || !isInt(t)) && (x < 10 ? g.sub % 10 === 0 && g.sub % 100 !== 10 : x < 100 && g.sub % 100 === 0));
          if (room) g.sub += x; else groups.push(g = { mil: 0, sub: x });
        }
        i = j + 1;
      }
      const n = groups.map(x => x.mil * 1000 + x.sub), rest = n.slice(1);
      if (i - start === 1 && /^uma?$/.test(tk[start])) out.push(tk[start]);
      else if (n.length === 1) out.push(String(n[0]));
      else if (comma) out.push(n.slice(0, comma).join('') + ',' + n.slice(comma).join(''));
      else if (n.length >= 4 && n.every(x => x < 10)) out.push(n.join(''));
      else if (n[0] >= 1000) out.push(...n.map(String));
      else if (n.length === 2 && n[1] >= 100) out.push(`${n[0]}.${String(n[1]).padStart(3, '0')}`);
      else out.push(`${n[0]},${rest.length === 1 && rest[0] < 10 ? '0' : ''}${rest.join('')}`);
    }
    return out.join(' ')
      .replace(/(\d+) (?:reais|real) e (\d{1,2})(?![\d.,])(?: centavos)?(?! (?:litros?|l|reais|km|quil\S*)(?: |$))/g, (_, a, b) => `${a},${b.padStart(2, '0')} reais`);
  }

  const AFTER = [
    ['price', /^ ?(?:reais )?(?:por|o|no|cada|pelo|\/|em cada) ?(?:o )?(?:litro|l)(?= |$)/],
    ['liters', /^ ?(?:litros?|l)(?= |$)/],
    ['km', /^ ?(?:km|kms|quil[ôo]metros?|kil[ôo]metros?)(?= |$)/],
    ['total', /^ ?(?:reais )?(?:no total|ao todo|de total)(?= |$)/]];
  const BEFORE = [
    ['km', /(?:^| )(?:km|quilometragem|quil[ôo]metros?|hod[ôo]metro|od[ôo]metro|marcando|painel)(?= |$)/g],
    ['price', /(?:^| )(?:litro|preço)(?= |$)/g],
    ['total', /(?:^| )(?:total|todo|tudo|deu)(?= |$)/g]];

  /* Tira nomes com número ("S10", "Arla 32") antes de procurar valores. */
  const names = t => t.toLowerCase().replace(/arla[ -]*(32|trinta e dois)/g, 'arla')
    .replace(/diesel (?:s|esse|ésse)[ -]?(10|dez|500|quinhentos)(?![\d.,])/g, (_, n) => /^(10|dez)$/.test(n) ? 'dieselsdez' : 'dieselsquinhentos')
    .replace(/(^|\s)s[ -]?(10|dez|500|quinhentos)(?![\d.,])/g, (_, a, n) => a + (/^(10|dez)$/.test(n) ? 'dieselsdez' : 'dieselsquinhentos'));

  function when(s, today, r) {
    if (/(^| )anteontem( |$)/.test(s)) r.date = C.addDays(today, -2);
    else if (/(^| )ontem( |$)/.test(s)) r.date = C.addDays(today, -1);
    /* "dia 12": o mais recente que não seja futuro */
    s = s.replace(/(^| )dia (\d{1,2})(?= |$)/, (_, a, d) => {
      for (let i = 0; i < 62; i++) { const x = C.addDays(today, -i); if (Number(x.slice(8)) === Number(d)) { r.date = x; break; } }
      return a;
    });
    return s;
  }

  const KINDS = [['pedagio', /ped[áa]gio/], ['arla', /arla/], ['comida', /almo[çc]|jant|caf[ée]|comida|marmita|refei[çc]|lanche|aliment/],
    ['chapa', /chapa|descarga/], ['borracharia', /borrach|pneu|remendo/], ['patio', /estaciona|p[áa]tio|pernoite/],
    ['comissao', /comiss|agenci/], ['lavagem', /lava/]];
  function expense(text, today) {
    const r = {}, s = when(digits(names(text)), today, r), ns = [];
    for (const m of s.matchAll(/\d+(?:[.,]\d+)*/g)) {
      const post = s.slice(m.index + m[0].length);
      if (/^ ?(?:litros?|l|km|kms|quil[ôo]metros?|eixos?|pra[çc]as?|dias?)(?= |$)/.test(post)) continue;
      ns.push({ n: C.money(m[0]), money: /r\$ ?$/.test(s.slice(0, m.index)) || /^ ?(?:reais|real)(?= |$)/.test(post) });
    }
    const v = ns.find(x => x.money && x.n > 0) || ns.find(x => x.n > 0);
    if (v) r.value = v.n;
    r.many = ns.length > 1;
    const k = KINDS.find(([, re]) => re.test(s));
    if (k) r.type = k[0];
    return r;
  }

  function parse(text, today) {
    const r = {}, s = when(digits(names(text)), today, r);
    const loose = []; let end = 0;
    const set = (k, raw) => { if (!(k in r)) r[k] = k === 'km' ? C.int(raw) : k === 'total' ? C.money(raw) : C.num(raw); };
    for (const m of s.matchAll(/\d+(?:[.,]\d+)*/g)) {
      const pre = s.slice(end, m.index), post = s.slice(m.index + m[0].length); end = m.index + m[0].length;
      const a = AFTER.find(([, re]) => re.test(post));
      if (a) { set(a[0], m[0]); end += post.match(a[1])[0].length; continue; }
      let best = null, at = -1;
      for (const [k, re] of BEFORE) for (const h of pre.matchAll(re)) if (h.index > at) { at = h.index; best = k; }
      const money = /r\$ ?$/.test(pre) || /^ ?(?:reais|real)(?= |$)/.test(post);
      if (best === 'km' && money) best = null;
      if (best) set(best, m[0]); else loose.push({ raw: m[0], money: money || /(paguei|gastei|custou|foi)( |$)/.test(pre) });
    }
    for (const { raw, money } of loose) {
      const n = money ? C.money(raw) : C.num(raw);
      if (money) set(n < 20 ? 'price' : 'total', raw);
      else if (C.int(raw) >= 1000 && !raw.includes(',') && !('km' in r)) set('km', raw);
      else if (n < 20 && /[.,]/.test(raw)) set('price', raw);
    }
    /* ditado sem vírgula: 589 -> 5,89 */
    if (r.price >= 100) r.price = r.price / (r.price >= 1000 ? 1000 : 100);
    for (const k of ['km', 'liters', 'price', 'total']) if (k in r && !(r[k] > 0)) delete r[k];
    if (/dieselsdez/.test(s)) r.type = 's10'; else if (/dieselsquinhentos/.test(s)) r.type = 's500'; else if (/diesel|d[ií]sel/.test(s)) r.type = 'diesel'; else if (/etanol|[áa]lcool/.test(s)) r.type = 'etanol'; else if (/gasolina/.test(s)) r.type = 'gasolina';
    if (/(não|nao|sem) (completei|enchi|completar|encher|completou|encheu)|parcial/.test(s)) r.full = false;
    else if (/completei|completou|enchi|encheu|tanque cheio/.test(s)) r.full = true;
    return r;
  }
  if (typeof module !== 'undefined') module.exports = { parse, expense, digits }; else root.Voz = { parse, expense };
})(typeof window === 'undefined' ? globalThis : window);
