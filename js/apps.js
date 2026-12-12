/* The 12 calculator apps besides Calculate. Each app: { id, name, glyph, color, render(root, ctx) }. */
(function () {
    'use strict';
    const C = Calc, S = C.S, esc = C.esc;

    /* ---------- helpers ---------- */
    function num(s, dflt) {
        s = String(s == null ? '' : s).trim();
        if (!s) {
            if (dflt !== undefined) return dflt;
            throw C.E('Fill in every box');
        }
        const v = C.evaluate(s);
        if (typeof v !== 'number') throw C.E('That needs a single number');
        return v;
    }

    const D = v => C.fmt(v, 'dec'), X = v => C.fmt(v, 'std');
    const seg = (g, opts, cur) => `<div class="seg" data-g="${g}">` + opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('') + '</div>';
    const tabs = (g, opts, cur) => `<div class="tabs" role="tablist" data-g="${g}">` + opts.map(([v, l]) => `<button type="button" role="tab" data-v="${v}" aria-selected="${v === cur}">${l}</button>`).join('') + '</div>';
    const kv = rows => '<div class="kv">' + rows.map(([k, v]) => `<div><span>${k}</span><span>${v}</span></div>`).join('') + '</div>';
    const errBox = m => `<span class="err">${esc(m)}</span>`;
    const fld = (label, id, val, ph = '') => `<label class="f">${label}<input class="in" id="${id}" value="${esc(val == null ? '' : val)}" placeholder="${esc(ph)}" autocomplete="off" spellcheck="false"></label>`;

    function onSeg(root, fn) {
        root.addEventListener('click', e => {
            const b = e.target.closest('[data-g] [data-v]');
            if (b) fn(b.closest('[data-g]').dataset.g, b.dataset.v);
        });
    }

    function insertAt(inp, t) {
        const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? a;
        inp.value = inp.value.slice(0, a) + t + inp.value.slice(b);
        inp.focus();
        inp.setSelectionRange(a + t.length, a + t.length);
        inp.dispatchEvent(new Event('input', {bubbles: true}));
    }

    const tick = v => {
        const a = Math.abs(v);
        if (a === 0) return '0';
        if (a >= 1e5 || a < 1e-3) return v.toExponential(1).replace('-', '−');
        return String(parseFloat(v.toPrecision(4))).replace('-', '−');
    };

    function niceTicks(a, b, n = 5) {
        const span = b - a, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0))), r = step0 / mag;
        const step = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag, out = [];
        for (let v = Math.ceil(a / step) * step; v <= b + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
        return out;
    }

    const COL = ['var(--op)', 'var(--acc)', '#12a594'];

// o: { lines:[{pts,color}], dots:[{pts,color}], bars:{pts:[[x,y]],hl:fn,w}, area:{pts,color}, xr, yr, marks:[x] }
    function chart(el, o) {
        el._o = o;
        if (!el._ro && window.ResizeObserver) {
            el._ro = new ResizeObserver(() => {
                const w = Math.round(el.clientWidth);
                if (w && Math.abs(w - (el._w || 0)) > 4 && el._o && el.isConnected && el.querySelector('svg')) chart(el, el._o);
            });
            el._ro.observe(el);
        }
        const W = Math.max(280, Math.round(el.clientWidth || 600)), H = W < 420 ? 200 : 230,
            m = {l: 44, r: 12, t: 12, b: 28};
        el._w = Math.round(el.clientWidth);
        const all = [];
        (o.lines || []).forEach(s => s.pts.forEach(p => Number.isFinite(p[1]) && all.push(p)));
        (o.dots || []).forEach(s => s.pts.forEach(p => all.push(p)));
        if (o.bars) o.bars.pts.forEach(p => {
            all.push(p);
            all.push([p[0], 0]);
        });
        if (o.area) o.area.pts.forEach(p => all.push(p));
        if (!all.length) {
            el.innerHTML = '';
            return;
        }
        let [x0, x1] = o.xr || [Math.min(...all.map(p => p[0])), Math.max(...all.map(p => p[0]))];
        let [y0, y1] = o.yr || [Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[1]))];
        if (x0 === x1) {
            x0 -= 1;
            x1 += 1;
        }
        if (y0 === y1) {
            y0 -= 1;
            y1 += 1;
        }
        if (!o.yr) {
            const py = (y1 - y0) * 0.08;
            y0 -= py;
            y1 += py;
        }
        if (o.bars) {
            const pb = o.bars.w || 1;
            x0 -= pb / 2;
            x1 += pb / 2;
        }
        const sx = x => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r),
            sy = y => H - m.b - (y - y0) / (y1 - y0) * (H - m.t - m.b);
        let g = '';
        niceTicks(y0, y1, 4).forEach(v => {
            g += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(v)}" y2="${sy(v)}" stroke="var(--line)" stroke-width="1"/><text x="${m.l - 6}" y="${sy(v) + 4}" text-anchor="end">${tick(v)}</text>`;
        });
        niceTicks(x0, x1, Math.max(3, Math.floor(W / 90))).forEach(v => {
            g += `<text x="${sx(v)}" y="${H - 8}" text-anchor="middle">${tick(v)}</text>`;
        });
        if (y0 < 0 && y1 > 0) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(0)}" y2="${sy(0)}" stroke="var(--soft)" stroke-width="1.2"/>`;
        if (x0 < 0 && x1 > 0) g += `<line x1="${sx(0)}" x2="${sx(0)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--soft)" stroke-width="1.2"/>`;
        if (o.area && o.area.pts.length) {
            const p = o.area.pts;
            g += `<path d="M${sx(p[0][0])},${sy(0)} ${p.map(q => 'L' + sx(q[0]) + ',' + sy(q[1])).join(' ')} L${sx(p[p.length - 1][0])},${sy(0)}Z" fill="${o.area.color}" opacity=".35"/>`;
        }
        if (o.bars) {
            const bw = Math.max(1, (sx(x0 + (o.bars.w || 1)) - sx(x0)) * 0.8);
            o.bars.pts.forEach(p => {
                const hl = o.bars.hl && o.bars.hl(p[0]);
                g += `<rect x="${sx(p[0]) - bw / 2}" y="${Math.min(sy(p[1]), sy(0))}" width="${bw}" height="${Math.abs(sy(0) - sy(p[1]))}" rx="2" fill="${hl ? 'var(--acc)' : 'var(--op)'}" opacity="${hl ? 1 : 0.45}"/>`;
            });
        }
        (o.lines || []).forEach((s, i) => {
            let d = '', pen = false;
            s.pts.forEach(p => {
                if (!Number.isFinite(p[1]) || p[1] < y0 - (y1 - y0) * 5 || p[1] > y1 + (y1 - y0) * 5) {
                    pen = false;
                    return;
                }
                d += (pen ? 'L' : 'M') + sx(p[0]).toFixed(1) + ',' + sy(p[1]).toFixed(1);
                pen = true;
            });
            g += `<path d="${d}" fill="none" stroke="${s.color || COL[i]}" stroke-width="2.5" stroke-linejoin="round"/>`;
        });
        (o.dots || []).forEach((s, i) => s.pts.forEach(p => {
            g += `<circle cx="${sx(p[0])}" cy="${sy(p[1])}" r="${s.r || 4.5}" fill="${s.color || COL[i]}" stroke="var(--body)" stroke-width="1.5"/>`;
        }));
        el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || 'Chart')}"><defs><clipPath id="cp"><rect x="${m.l}" y="${m.t - 6}" width="${W - m.l - m.r}" height="${H - m.t - m.b + 12}"/></clipPath></defs><g>${g}</g></svg>`;
    }

    function exprPanel(root, ctx, o) {
        const s = ctx.state;
        if (!Array.isArray(s.hist)) s.hist = [];
        root.insertAdjacentHTML('beforeend', `<div class="ap"><div class="row" style="flex-wrap:nowrap"><input class="in" id="ee" placeholder="${esc(o.ph)}" value="${esc(s.last || '')}" autocomplete="off" spellcheck="false" style="flex:1"><button class="btn" id="eg" type="button">=</button></div>
  <div class="chips" id="ec">${o.chips.map(c => `<button type="button" data-c="${esc(c[0])}">${esc(c[1] || c[0])}</button>`).join('')}</div>
  ${o.extra || ''}<div class="scr" id="eo" aria-live="polite"><span class="lbl">${esc(o.hint)}</span></div>
  <div><h3 style="margin-bottom:6px">History</h3><ul class="cl" id="eh"></ul></div></div>`);
        const inp = root.querySelector('#ee'), out = root.querySelector('#eo'), hl = root.querySelector('#eh');
        const paintH = () => {
            hl.innerHTML = s.hist.length ? s.hist.map((x, i) => {
                let r = '';
                try {
                    r = o.show(o.run(x, true));
                } catch (e) {
                    r = '<span class="err">' + esc(e.message) + '</span>';
                }
                return `<li><button type="button" data-h="${i}" style="grid-template-columns:1fr auto"><span class="s" style="overflow-wrap:anywhere">${C.pretty(x)}</span><span>${r}</span></button></li>`;
            }).join('') : '<li class="empty" style="padding:4px 0">Results you calculate appear here.</li>';
        };
        const go = () => {
            const x = inp.value.trim();
            if (!x) return;
            try {
                const v = o.run(x);
                out.innerHTML = '<div class="lbl">' + C.pretty(x) + ' =</div><div class="big">' + o.show(v) + '</div>';
                if (s.hist[0] !== x) s.hist.unshift(x);
                s.hist = s.hist.slice(0, 20);
                s.last = x;
                ctx.save();
                paintH();
                if (o.after) o.after(v);
            } catch (e) {
                out.innerHTML = errBox(e.calc ? e.message : 'Check the expression');
            }
        };
        root.querySelector('#eg').addEventListener('click', go);
        inp.addEventListener('keydown', e => {
            if (e.key === 'Enter') go();
        });
        root.querySelector('#ec').addEventListener('click', e => {
            const b = e.target.closest('[data-c]');
            if (b) insertAt(inp, b.dataset.c);
        });
        hl.addEventListener('click', e => {
            const b = e.target.closest('[data-h]');
            if (b) {
                inp.value = s.hist[+b.dataset.h];
                go();
            }
        });
        paintH();
        return {go, inp, paintH};
    }

    /* ---------- Statistics ---------- */
    const STYPES = [['1', '1-Variable'], ['lin', 'y = a + bx'], ['quad', 'y = a + bx + cx²'], ['log', 'y = a + b·ln x'], ['eexp', 'y = a·e^(bx)'], ['abexp', 'y = a·bˣ'], ['pow', 'y = a·xᵇ'], ['inv', 'y = a + b/x']];

    function median(a) {
        const n = a.length, h = n >> 1;
        return n % 2 ? a[h] : (a[h - 1] + a[h]) / 2;
    }

    function linreg(X, Y, W) {
        const n = W.reduce((a, b) => a + b, 0), mx = X.reduce((a, x, i) => a + W[i] * x, 0) / n,
            my = Y.reduce((a, y, i) => a + W[i] * y, 0) / n;
        let Sxx = 0, Syy = 0, Sxy = 0;
        X.forEach((x, i) => {
            Sxx += W[i] * (x - mx) ** 2;
            Syy += W[i] * (Y[i] - my) ** 2;
            Sxy += W[i] * (x - mx) * (Y[i] - my);
        });
        if (Sxx === 0) throw C.E('All x values are the same, so there is no line');
        const b = Sxy / Sxx;
        return {a: my - b * mx, b, r: Syy === 0 ? 1 : Sxy / Math.sqrt(Sxx * Syy)};
    }

    function regress(t, X, Y, W) {
        const n = W.reduce((a, b) => a + b, 0);
        if (t === 'quad') {
            const s = k => X.reduce((a, x, i) => a + W[i] * x ** k, 0),
                sy = k => X.reduce((a, x, i) => a + W[i] * x ** k * Y[i], 0);
            const [a, b, c] = C.solveLinear([[n, s(1), s(2)], [s(1), s(2), s(3)], [s(2), s(3), s(4)]], [sy(0), sy(1), sy(2)]);
            const f = x => a + b * x + c * x * x, my = sy(0) / n;
            const ssr = X.reduce((q, x, i) => q + W[i] * (Y[i] - f(x)) ** 2, 0),
                sst = Y.reduce((q, y, i) => q + W[i] * (y - my) ** 2, 0);
            return {
                a, b, c, R2: sst ? 1 - ssr / sst : 1, f, inv: y => {
                    const r = C.polyRoots([c, b, a - y]).filter(z => z.im === 0).map(z => z.re);
                    return r;
                }
            };
        }
        const chk = (ok, m) => {
            if (!ok) throw C.E(m);
        };
        if (['log', 'pow'].includes(t)) chk(X.every(x => x > 0), 'This regression needs every x to be positive');
        if (['eexp', 'abexp', 'pow'].includes(t)) chk(Y.every(y => y > 0), 'This regression needs every y to be positive');
        if (t === 'inv') chk(X.every(x => x !== 0), 'This regression needs every x to be non-zero');
        const tx = {log: Math.log, pow: Math.log, inv: x => 1 / x}[t] || (x => x),
            ty = ['eexp', 'abexp', 'pow'].includes(t) ? Math.log : (y => y);
        const L = linreg(X.map(tx), Y.map(ty), W);
        let a = L.a, b = L.b;
        if (t === 'eexp' || t === 'pow') a = Math.exp(L.a);
        if (t === 'abexp') {
            a = Math.exp(L.a);
            b = Math.exp(L.b);
        }
        const f = {
            lin: x => a + b * x,
            log: x => a + b * Math.log(x),
            inv: x => a + b / x,
            eexp: x => a * Math.exp(b * x),
            abexp: x => a * Math.pow(b, x),
            pow: x => a * Math.pow(x, b)
        }[t];
        const inv = {
            lin: y => (y - a) / b,
            log: y => Math.exp((y - a) / b),
            inv: y => b / (y - a),
            eexp: y => Math.log(y / a) / b,
            abexp: y => Math.log(y / a) / Math.log(b),
            pow: y => Math.pow(y / a, 1 / b)
        }[t];
        return {a, b, r: L.r, f, inv: y => [inv(y)]};
    }

    const statApp = {
        id: 'stat', name: 'Statistics', glyph: 'x̄', color: '#0e7c86',
        render(root, ctx) {
            const s = ctx.state;
            if (!STYPES.some(t => t[0] === s.type)) s.type = '1';
            if (!Array.isArray(s.rows) || !s.rows.length) s.rows = [[1, '2.1'], [2, '3.9'], [3, '6.2'], [4, '7.8'], [5, '10.1'], [6, '11.7']].map(([x, y]) => ({
                x: String(x),
                y,
                f: ''
            }));
            s.freq = !!s.freq;
            root.innerHTML = `<div class="ap">
      <div class="fl"><label class="f">Type<select class="in" id="ty">${STYPES.map(t => `<option value="${t[0]}" ${t[0] === s.type ? 'selected' : ''}>${t[1]}</option>`).join('')}</select></label>
      <label class="f">Frequency column<select class="in" id="fq"><option value="0">Off</option><option value="1" ${s.freq ? 'selected' : ''}>On</option></select></label></div>
      <div class="tscr card" style="padding:6px"><table class="dt"><thead id="th"></thead><tbody id="tb"></tbody></table></div>
      <div class="row"><button class="btn2" id="add" type="button">Add row</button><button class="btn2" id="clr" type="button">Clear data</button></div>
      <details><summary style="cursor:pointer;font-size:14px;color:var(--soft)">Paste a list of numbers</summary><textarea class="in" id="pt" rows="4" style="margin-top:8px" placeholder="One row per line, like: 3, 7 (x, y) or 3, 7, 2 (x, y, freq)"></textarea><button class="btn2" id="pb" type="button" style="margin-top:6px">Replace data with this</button></details>
      <div class="scr" id="out"></div>
      <div class="card chart" id="ch"></div>
      <div id="estW"></div></div>`;
            const $ = q => root.querySelector(q), tb = $('#tb');
            const two = () => s.type !== '1';
            const head = () => {
                $('#th').innerHTML = `<tr><th></th><th>x</th>${two() ? '<th>y</th>' : ''}${s.freq ? '<th>Freq</th>' : ''}<th></th></tr>`;
            };
            const rowHtml = (r, i) => `<tr><td class="n">${i + 1}</td><td><input class="in" data-r="${i}" data-c="x" value="${esc(r.x)}" aria-label="x${i + 1}"></td>${two() ? `<td><input class="in" data-r="${i}" data-c="y" value="${esc(r.y)}" aria-label="y${i + 1}"></td>` : ''}${s.freq ? `<td><input class="in" data-r="${i}" data-c="f" value="${esc(r.f)}" placeholder="1" aria-label="Frequency ${i + 1}"></td>` : ''}<td><button class="btn2" type="button" data-del="${i}" aria-label="Delete row ${i + 1}" style="min-height:38px;padding:4px 10px">✕</button></td></tr>`;
            const table = () => {
                head();
                tb.innerHTML = s.rows.map(rowHtml).join('');
            };
            const estW = () => {
                $('#estW').innerHTML = two() ? `<div class="fl">${fld('Estimate ŷ from x', 'ex', s.ex || '', 'x')}${fld('Estimate x̂ from y', 'ey', s.ey || '', 'y')}</div><div class="scr" id="est" style="margin-top:10px"></div>` : '';
            };

            function compute() {
                const Xs = [], Ys = [], Ws = [];
                tb.querySelectorAll('input').forEach(i => i.classList.remove('bad'));
                s.rows.forEach((r, i) => {
                    if (!r.x.trim() && (!two() || !r.y.trim())) return;
                    let ok = true;
                    const g = (c, d) => {
                        try {
                            return num(r[c], d);
                        } catch (e) {
                            ok = false;
                            const el = tb.querySelector(`[data-r="${i}"][data-c="${c}"]`);
                            if (el) el.classList.add('bad');
                            return 0;
                        }
                    };
                    const x = g('x'), y = two() ? g('y') : 0, w = s.freq ? g('f', 1) : 1;
                    if (w < 0) {
                        ok = false;
                    }
                    if (ok && w > 0) {
                        Xs.push(x);
                        Ys.push(y);
                        Ws.push(w);
                    }
                });
                const out = $('#out'), ch = $('#ch');
                const n = Ws.reduce((a, b) => a + b, 0);
                if (!n) {
                    out.innerHTML = '<span class="lbl">Enter some data to see the statistics.</span>';
                    ch.innerHTML = '';
                    return;
                }
                const sum = f => Xs.reduce((a, x, i) => a + Ws[i] * f(x, Ys[i]), 0);
                const Sx = sum(x => x), mx = Sx / n, vx = sum(x => (x - mx) ** 2) / n;
                const rows = [['n', D(n)], ['x̄', D(mx)], ['Σx', D(Sx)], ['Σx²', D(sum(x => x * x))], ['σ²x', D(vx)], ['σx', D(Math.sqrt(vx))]];
                if (n > 1) rows.push(['s²x', D(vx * n / (n - 1))], ['sx', D(Math.sqrt(vx * n / (n - 1)))]);
                rows.push(['min(x)', D(Math.min(...Xs))]);
                let q = null;
                if (Ws.every(Number.isInteger) && n <= 10000) {
                    const L = [];
                    Xs.forEach((x, i) => {
                        for (let k = 0; k < Ws[i]; k++) L.push(x);
                    });
                    L.sort((a, b) => a - b);
                    const h = L.length >> 1, lo = L.slice(0, h), hi = L.slice(L.length - h);
                    q = {q1: L.length > 1 ? median(lo) : L[0], med: median(L), q3: L.length > 1 ? median(hi) : L[0]};
                    rows.push(['Q₁', D(q.q1)], ['Med', D(q.med)], ['Q₃', D(q.q3)]);
                } else rows.push(['Quartiles', '<span class="lbl">need whole-number frequencies</span>']);
                rows.push(['max(x)', D(Math.max(...Xs))]);
                if (!two()) {
                    out.innerHTML = kv(rows);
                    // box plot + dots
                    const W = Math.max(300, ch.clientWidth || 600), H = 150, lo = Math.min(...Xs), hi = Math.max(...Xs),
                        pad = (hi - lo || 1) * 0.06;
                    const sx = v => 20 + (v - lo + pad) / (hi - lo + 2 * pad) * (W - 40);
                    let g = niceTicks(lo - pad, hi + pad, Math.max(3, Math.floor(W / 90))).map(v => `<text x="${sx(v)}" y="${H - 6}" text-anchor="middle">${tick(v)}</text>`).join('');
                    if (q) g += `<line x1="${sx(lo)}" x2="${sx(hi)}" y1="50" y2="50" stroke="var(--soft)" stroke-width="2"/><rect x="${sx(q.q1)}" y="28" width="${Math.max(1, sx(q.q3) - sx(q.q1))}" height="44" rx="6" fill="var(--op)" opacity=".25" stroke="var(--op)" stroke-width="2"/><line x1="${sx(q.med)}" x2="${sx(q.med)}" y1="28" y2="72" stroke="var(--acc)" stroke-width="3"/><line x1="${sx(lo)}" x2="${sx(lo)}" y1="38" y2="62" stroke="var(--soft)" stroke-width="2"/><line x1="${sx(hi)}" x2="${sx(hi)}" y1="38" y2="62" stroke="var(--soft)" stroke-width="2"/>`;
                    const stack = {};
                    Xs.forEach((x, i) => {
                        const k = x;
                        stack[k] = stack[k] || 0;
                        for (let j = 0; j < Math.min(Ws[i], 12); j++) {
                            g += `<circle cx="${sx(x)}" cy="${100 - stack[k] * 7}" r="3.5" fill="var(--op)"/>`;
                            stack[k]++;
                        }
                    });
                    ch.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Box plot of the data">${g}</svg><p class="note" style="margin:4px 0 0;font-size:13px;color:var(--soft)">Box plot: the box spans Q₁ to Q₃, the orange line is the median.</p>`;
                    return;
                }
                const Sy = sum((x, y) => y), my = Sy / n, vy = sum((x, y) => (y - my) ** 2) / n;
                rows.push(['ȳ', D(my)], ['Σy', D(Sy)], ['Σy²', D(sum((x, y) => y * y))], ['Σxy', D(sum((x, y) => x * y))], ['Σx³', D(sum(x => x ** 3))], ['Σx²y', D(sum((x, y) => x * x * y))], ['Σx⁴', D(sum(x => x ** 4))], ['σ²y', D(vy)], ['σy', D(Math.sqrt(vy))]);
                if (n > 1) rows.push(['sy', D(Math.sqrt(vy * n / (n - 1)))]);
                rows.push(['min(y)', D(Math.min(...Ys))], ['max(y)', D(Math.max(...Ys))]);
                let reg = null, regHtml;
                try {
                    reg = regress(s.type, Xs, Ys, Ws);
                    const rr = [['a', D(reg.a)], ['b', D(reg.b)]];
                    if (reg.c !== undefined) rr.push(['c', D(reg.c)], ['R²', D(reg.R2)]); else rr.push(['r', D(reg.r)], ['r²', D(reg.r * reg.r)]);
                    regHtml = `<div class="lbl" style="margin-bottom:4px">Regression: ${STYPES.find(t => t[0] === s.type)[1]}</div>` + kv(rr);
                } catch (e) {
                    regHtml = errBox(e.message);
                }
                out.innerHTML = regHtml + '<div class="lbl" style="margin:12px 0 4px">Summary</div>' + kv(rows);
                const lo = Math.min(...Xs), hi = Math.max(...Xs), pad = (hi - lo || 1) * 0.05;
                const line = reg ? Array.from({length: 121}, (_, k) => {
                    const x = lo - pad + (hi - lo + 2 * pad) * k / 120;
                    let y;
                    try {
                        y = reg.f(x);
                    } catch (e) {
                        y = NaN;
                    }
                    return [x, y];
                }) : [];
                chart(ch, {
                    dots: [{pts: Xs.map((x, i) => [x, Ys[i]])}],
                    lines: reg ? [{pts: line, color: 'var(--acc)'}] : [],
                    yr: [Math.min(...Ys), Math.max(...Ys)].map((v, i, a) => v + (i ? 1 : -1) * ((a[1] - a[0]) || 1) * 0.12),
                    label: 'Scatter plot with regression curve'
                });
                const est = $('#est');
                if (est) {
                    const parts = [];
                    try {
                        if ((s.ex || '').trim()) parts.push(['ŷ', D(reg.f(num(s.ex)))]);
                    } catch (e) {
                        parts.push(['ŷ', errBox(e.message)]);
                    }
                    try {
                        if ((s.ey || '').trim()) {
                            const xs = reg.inv(num(s.ey));
                            if (!xs.length || xs.some(v => !Number.isFinite(v))) parts.push(['x̂', errBox('No x gives that y')]); else xs.forEach((v, i) => parts.push([xs.length > 1 ? 'x̂' + (i + 1) : 'x̂', D(v)]));
                        }
                    } catch (e) {
                        parts.push(['x̂', errBox(e.message)]);
                    }
                    est.innerHTML = parts.length ? kv(parts) : '<span class="lbl">Type an x or a y to estimate from the regression.</span>';
                }
            }

            table();
            estW();
            compute();
            root.addEventListener('input', e => {
                const i = e.target;
                if (i.dataset.r !== undefined) {
                    s.rows[+i.dataset.r][i.dataset.c] = i.value;
                    ctx.save();
                    compute();
                } else if (i.id === 'ex' || i.id === 'ey') {
                    s[i.id] = i.value;
                    ctx.save();
                    compute();
                }
            });
            root.addEventListener('keydown', e => {
                const i = e.target;
                if (e.key !== 'Enter' || i.dataset.r === undefined) return;
                e.preventDefault();
                const r = +i.dataset.r + 1;
                if (r >= s.rows.length) {
                    s.rows.push({x: '', y: '', f: ''});
                    table();
                }
                const nx = tb.querySelector(`[data-r="${r}"][data-c="${i.dataset.c}"]`);
                if (nx) nx.focus();
            });
            root.addEventListener('change', e => {
                if (e.target.id === 'ty') {
                    s.type = e.target.value;
                    ctx.save();
                    table();
                    estW();
                    compute();
                }
                if (e.target.id === 'fq') {
                    s.freq = e.target.value === '1';
                    ctx.save();
                    table();
                    compute();
                }
            });
            root.addEventListener('click', e => {
                const d = e.target.closest('[data-del]');
                if (d) {
                    s.rows.splice(+d.dataset.del, 1);
                    if (!s.rows.length) s.rows.push({x: '', y: '', f: ''});
                    ctx.save();
                    table();
                    compute();
                }
                if (e.target.id === 'add') {
                    s.rows.push({x: '', y: '', f: ''});
                    ctx.save();
                    table();
                    tb.querySelector(`[data-r="${s.rows.length - 1}"]`).focus();
                }
                if (e.target.id === 'clr') {
                    s.rows = [{x: '', y: '', f: ''}];
                    ctx.save();
                    table();
                    compute();
                }
                if (e.target.id === 'pb') {
                    const lines = $('#pt').value.split(/\n+/).map(l => l.trim()).filter(Boolean);
                    if (!lines.length) return;
                    const multi = lines.length === 1 && !two() && /[\s,;]/.test(lines[0]);
                    s.rows = multi ? lines[0].split(/[\s,;]+/).filter(Boolean).map(x => ({
                        x,
                        y: '',
                        f: ''
                    })) : lines.map(l => {
                        const p = l.split(/[\s,;\t]+/);
                        return {x: p[0] || '', y: two() ? p[1] || '' : '', f: (two() ? p[2] : p[1]) || ''};
                    });
                    if (s.rows.some(r => r.f)) s.freq = true;
                    ctx.save();
                    const h = document.createElement('div');
                    h.className = root.className;
                    root.replaceWith(h);
                    statApp.render(h, ctx);
                }
            });
        }
    };

    /* ---------- Distribution ---------- */
    const DTYPES = [['npd', 'Normal PD'], ['ncd', 'Normal CD'], ['inv', 'Inverse Normal'], ['bpd', 'Binomial PD'], ['bcd', 'Binomial CD'], ['ppd', 'Poisson PD'], ['pcd', 'Poisson CD']];
    const DFIELDS = {
        npd: [['x', 'x (or a list: 1, 2, 3)', '0'], ['sd', 'σ', '1'], ['mu', 'μ', '0']],
        ncd: [['lo', 'Lower (blank = −∞)', '-1'], ['hi', 'Upper (blank = ∞)', '1'], ['sd', 'σ', '1'], ['mu', 'μ', '0']],
        inv: [['area', 'Area', '0.95'], ['sd', 'σ', '1'], ['mu', 'μ', '0']],
        bpd: [['x', 'x (or a list)', '3'], ['N', 'N (trials)', '10'], ['p', 'p', '0.5']],
        bcd: [['lo', 'Lower', '0'], ['hi', 'Upper', '3'], ['N', 'N (trials)', '10'], ['p', 'p', '0.5']],
        ppd: [['x', 'x (or a list)', '2'], ['lam', 'λ', '3']],
        pcd: [['lo', 'Lower', '0'], ['hi', 'Upper', '2'], ['lam', 'λ', '3']]
    };
    const distApp = {
        id: 'dist', name: 'Distribution', glyph: '∩', color: '#1c6fd1',
        render(root, ctx) {
            const s = ctx.state;
            if (!DFIELDS[s.type]) s.type = 'ncd';
            if (!s.v || typeof s.v !== 'object') s.v = {};
            if (!['L', 'R', 'C'].includes(s.tail)) s.tail = 'L';
            const draw = () => {
                const F = DFIELDS[s.type];
                root.innerHTML = `<div class="ap">${seg('t', DTYPES, s.type)}
        <div class="fl">${F.map(([k, l, d]) => fld(l, 'd_' + k, s.v[s.type + k] ?? d)).join('')}</div>
        ${s.type === 'inv' ? '<div><div class="sec" style="font-size:13px;color:var(--soft);margin-bottom:6px">Tail</div>' + seg('tail', [['L', 'Left'], ['R', 'Right'], ['C', 'Centre']], s.tail) + '</div>' : ''}
        <div class="scr" id="out" aria-live="polite"></div><div class="card chart" id="ch"></div></div>`;
                compute();
            };
            const val = (k, d) => {
                const el = root.querySelector('#d_' + k);
                return el ? el.value : d;
            };

            function compute() {
                const out = root.querySelector('#out'), ch = root.querySelector('#ch'), t = s.type;
                root.querySelectorAll('.in').forEach(i => i.classList.remove('bad'));
                const g = (k, opt) => {
                    const el = root.querySelector('#d_' + k);
                    try {
                        return num(el.value, opt);
                    } catch (e) {
                        el.classList.add('bad');
                        throw e;
                    }
                };
                try {
                    if (t[0] === 'n' || t === 'inv') {
                        const sd = g('sd'), mu = g('mu');
                        if (sd <= 0) throw C.E('σ must be greater than 0');
                        const curve = (lo, hi) => Array.from({length: 161}, (_, k) => {
                            const x = mu - 4 * sd + 8 * sd * k / 160;
                            return [x, C.P.normPdf(x, sd, mu)];
                        });
                        const shade = (lo, hi) => curve().filter(p => p[0] >= lo && p[0] <= hi);
                        if (t === 'npd') {
                            const xs = val('x').split(',').map(v => v.trim()).filter(Boolean).map(v => num(v));
                            if (!xs.length) throw C.E('Fill in x');
                            out.innerHTML = xs.length === 1 ? `<div class="lbl">p</div><div class="big">${D(C.P.normPdf(xs[0], sd, mu))}</div>` : `<table class="res-t"><tr><th>x</th><th>p</th></tr>${xs.map(x => `<tr><td>${D(x)}</td><td>${D(C.P.normPdf(x, sd, mu))}</td></tr>`).join('')}</table>`;
                            chart(ch, {
                                lines: [{pts: curve()}],
                                dots: [{pts: xs.map(x => [x, C.P.normPdf(x, sd, mu)]), color: 'var(--acc)'}],
                                label: 'Normal curve'
                            });
                        } else if (t === 'ncd') {
                            const lo = g('lo', -Infinity), hi = g('hi', Infinity);
                            if (lo > hi) throw C.E('Lower must not be more than Upper');
                            const p = C.P.normCdf(lo, hi, sd, mu);
                            out.innerHTML = kv([['p', '<span class="big">' + D(p) + '</span>'], ['z: Lower', Number.isFinite(lo) ? D((lo - mu) / sd) : '−∞'], ['z: Upper', Number.isFinite(hi) ? D((hi - mu) / sd) : '∞']]);
                            chart(ch, {
                                lines: [{pts: curve()}],
                                area: {pts: shade(lo, hi), color: 'var(--acc)'},
                                label: 'Normal curve with the probability shaded'
                            });
                        } else {
                            const a = g('area');
                            if (!(a > 0 && a < 1)) throw C.E('Area must be between 0 and 1');
                            let res, sh;
                            if (s.tail === 'L') {
                                const x = C.P.invNorm(a, sd, mu);
                                res = [['x', D(x)]];
                                sh = shade(-Infinity, x);
                            } else if (s.tail === 'R') {
                                const x = C.P.invNorm(1 - a, sd, mu);
                                res = [['x', D(x)]];
                                sh = shade(x, Infinity);
                            } else {
                                const x1 = C.P.invNorm((1 - a) / 2, sd, mu), x2 = 2 * mu - x1;
                                res = [['x₁', D(x1)], ['x₂', D(x2)]];
                                sh = shade(x1, x2);
                            }
                            out.innerHTML = kv(res.map(([k, v]) => [k, '<span class="big">' + v + '</span>']));
                            chart(ch, {
                                lines: [{pts: curve()}],
                                area: {pts: sh, color: 'var(--acc)'},
                                label: 'Normal curve'
                            });
                        }
                    } else {
                        const bin = t[0] === 'b';
                        let N, p, lam, pmf, lo, hi, mean, sdv;
                        if (bin) {
                            N = g('N');
                            p = g('p');
                            if (!Number.isInteger(N) || N < 0 || N > 100000) throw C.E('N must be a whole number from 0 to 100,000');
                            if (p < 0 || p > 1) throw C.E('p must be between 0 and 1');
                            pmf = k => C.P.binPmf(k, N, p);
                            mean = N * p;
                            sdv = Math.sqrt(N * p * (1 - p));
                            lo = 0;
                            hi = N;
                        } else {
                            lam = g('lam');
                            if (lam <= 0 || lam > 1e6) throw C.E('λ must be greater than 0');
                            pmf = k => C.P.poisPmf(k, lam);
                            mean = lam;
                            sdv = Math.sqrt(lam);
                            lo = 0;
                            hi = Math.ceil(lam + 10 * sdv + 10);
                        }
                        const a0 = Math.max(lo, Math.floor(mean - 4.5 * sdv) - 1),
                            a1 = Math.min(hi, Math.ceil(mean + 4.5 * sdv) + 1);
                        const span = a1 - a0 > 120 ? null : Array.from({length: a1 - a0 + 1}, (_, k) => [a0 + k, pmf(a0 + k)]);
                        if (t[1] === 'p') {
                            const xs = val('x').split(',').map(v => v.trim()).filter(Boolean).map(v => num(v));
                            if (!xs.length) throw C.E('Fill in x');
                            if (xs.some(x => !Number.isInteger(x) || x < 0)) throw C.E('x must be a whole number, 0 or more');
                            out.innerHTML = xs.length === 1 ? `<div class="lbl">P(X = ${D(xs[0])})</div><div class="big">${D(pmf(xs[0]))}</div>` : `<table class="res-t"><tr><th>x</th><th>p</th></tr>${xs.map(x => `<tr><td>${D(x)}</td><td>${D(pmf(x))}</td></tr>`).join('')}</table>`;
                            if (span) chart(ch, {
                                bars: {pts: span, hl: k => xs.includes(k)},
                                label: 'Probability bars'
                            }); else ch.innerHTML = '';
                        } else {
                            const L = g('lo', 0), U = g('hi');
                            if (!Number.isInteger(L) || !Number.isInteger(U) || L < 0 || U < L) throw C.E('Lower and Upper must be whole numbers with Lower ≤ Upper');
                            const top = Math.min(U, hi);
                            if (top - L > 2e6) throw C.E('That range is too large');
                            let sum = 0;
                            for (let k = L; k <= top; k++) sum += pmf(k);
                            out.innerHTML = `<div class="lbl">P(${D(L)} ≤ X ≤ ${D(U)})</div><div class="big">${D(Math.min(1, sum))}</div>`;
                            if (span) chart(ch, {
                                bars: {pts: span, hl: k => k >= L && k <= U},
                                label: 'Probability bars'
                            }); else ch.innerHTML = '';
                        }
                    }
                } catch (e) {
                    out.innerHTML = errBox(e.calc ? e.message : 'Check the values');
                    ch.innerHTML = '';
                }
            }

            root.addEventListener('input', e => {
                if (e.target.id && e.target.id.startsWith('d_')) {
                    s.v[s.type + e.target.id.slice(2)] = e.target.value;
                    ctx.save();
                    compute();
                }
            });
            onSeg(root, (g, v) => {
                if (g === 't') s.type = v;
                if (g === 'tail') s.tail = v;
                ctx.save();
                draw();
                const b = root.querySelector(`[data-g="${g}"] [data-v="${v}"]`);
                if (b) b.focus();
            });
            draw();
        }
    };

    /* ---------- Table ---------- */
    const tableApp = {
        id: 'table', name: 'Table', glyph: 'f(x)', color: '#7048c8',
        render(root, ctx) {
            const s = ctx.state;
            const d = {f: 'x^2 - 3x', g: '2x + 1', a: '-2', b: '5', h: '1'};
            for (const k in d) if (typeof s[k] !== 'string') s[k] = d[k];
            root.innerHTML = `<div class="ap"><div class="fl" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${fld('f(x) =', 't_f', s.f)}${fld('g(x) = (optional)', 't_g', s.g)}</div>
      <div class="fl">${fld('Start', 't_a', s.a)}${fld('End', 't_b', s.b)}${fld('Step', 't_h', s.h)}</div>
      <div class="scr" id="msg" style="display:none"></div>
      <div class="card chart" id="ch"></div><div class="tscr card" style="padding:0"><table class="dt" id="tt" style="font-size:15px"></table></div></div>`;
            const $ = q => root.querySelector(q);

            function compute() {
                root.querySelectorAll('.in').forEach(i => i.classList.remove('bad'));
                const msg = $('#msg');
                msg.style.display = 'none';
                try {
                    let f, g;
                    try {
                        f = C.fn(s.f);
                    } catch (e) {
                        $('#t_f').classList.add('bad');
                        throw e;
                    }
                    if (s.g.trim()) try {
                        g = C.fn(s.g);
                    } catch (e) {
                        $('#t_g').classList.add('bad');
                        throw e;
                    }
                    const a = num(s.a), b = num(s.b), h = num(s.h);
                    if (h <= 0) throw C.E('Step must be greater than 0');
                    if (b < a) throw C.E('End must be at least Start');
                    const n = Math.floor((b - a) / h + 1e-9) + 1;
                    if (n > 200) throw C.E('That makes ' + n + ' rows. Use a bigger step (200 rows at most).');
                    const ev = (fn, x) => {
                        try {
                            return fn({x});
                        } catch (e) {
                            return null;
                        }
                    };
                    const rows = Array.from({length: n}, (_, i) => {
                        const x = parseFloat((a + i * h).toPrecision(12));
                        return [x, ev(f, x), g ? ev(g, x) : undefined];
                    });
                    $('#tt').innerHTML = `<thead><tr><th style="padding:8px 10px"></th><th>x</th><th>f(x)</th>${g ? '<th>g(x)</th>' : ''}</tr></thead><tbody>` + rows.map((r, i) => `<tr style="border-top:1px solid var(--line)"><td class="n">${i + 1}</td><td>${D(r[0])}</td><td>${r[1] === null ? '<span style="color:var(--acc)">ERROR</span>' : D(r[1])}</td>${g ? `<td>${r[2] === null ? '<span style="color:var(--acc)">ERROR</span>' : D(r[2])}</td>` : ''}</tr>`).join('') + '</tbody>';
                    const dense = k => Array.from({length: 241}, (_, i) => {
                        const x = a + (b - a) * i / 240;
                        const v = ev(k, x);
                        return [x, v === null ? NaN : v];
                    });
                    const ys = rows.flatMap(r => [r[1], r[2]]).filter(v => typeof v === 'number');
                    const yr = ys.length ? [Math.min(...ys), Math.max(...ys)] : undefined;
                    if (yr) {
                        const p = (yr[1] - yr[0] || 1) * 0.1;
                        yr[0] -= p;
                        yr[1] += p;
                    }
                    chart($('#ch'), {
                        lines: [{pts: dense(f)}].concat(g ? [{pts: dense(g), color: 'var(--acc)'}] : []),
                        dots: [{
                            pts: rows.filter(r => r[1] !== null).map(r => [r[0], r[1]]),
                            r: 3.5
                        }].concat(g ? [{
                            pts: rows.filter(r => r[2] !== null).map(r => [r[0], r[2]]),
                            color: 'var(--acc)',
                            r: 3.5
                        }] : []),
                        yr,
                        label: 'Graph of f and g'
                    });
                } catch (e) {
                    msg.style.display = '';
                    msg.innerHTML = errBox(e.calc ? e.message : 'Check the functions');
                    $('#tt').innerHTML = '';
                    $('#ch').innerHTML = '';
                }
            }

            root.addEventListener('input', e => {
                const k = e.target.id && e.target.id.slice(2);
                if (k in d) {
                    s[k] = e.target.value;
                    ctx.save();
                    compute();
                }
            });
            compute();
        }
    };

    /* ---------- Equation ---------- */
    const VN = ['x', 'y', 'z', 't'];
    const SUP = ['', '', '²', '³', '⁴'];

    function polyLabel(d) {
        return Array.from({length: d + 1}, (_, i) => {
            const p = d - i;
            return String.fromCharCode(97 + i) + (p ? 'x' + SUP[p] : '');
        }).join(' + ') + ' = 0';
    }

    function rootHtml(z) {
        return C.cfmt(z, 'std', 'rect');
    }

    const eqApp = {
        id: 'eq', name: 'Equation', glyph: 'x=', color: '#d9480f',
        render(root, ctx) {
            const s = ctx.state;
            if (!['sim', 'poly', 'solve'].includes(s.tab)) s.tab = 'sim';
            if (![2, 3, 4].includes(s.n)) s.n = 2;
            if (![2, 3, 4].includes(s.d)) s.d = 2;
            const DEF = {
                2: [['2', '1', '5'], ['1', '-1', '1']],
                3: [['1', '1', '1', '6'], ['2', '-1', '1', '3'], ['1', '2', '-1', '2']],
                4: [['1', '1', '1', '1', '10'], ['1', '-1', '1', '-1', '-2'], ['2', '1', '-1', '1', '5'], ['1', '2', '1', '-1', '4']]
            };
            const PD = {2: ['1', '-1', '-1'], 3: ['1', '-6', '11', '-6'], 4: ['1', '0', '-5', '0', '4']};
            if (!s.sim || typeof s.sim !== 'object') s.sim = {};
            if (!s.poly || typeof s.poly !== 'object') s.poly = {};
            if (!s.sv || typeof s.sv !== 'object') s.sv = {eq: 'x^3 - 2x = 5', v: 'x', guess: '1'};
            const draw = () => {
                let body = '';
                if (s.tab === 'sim') {
                    const M = s.sim[s.n] = Array.isArray(s.sim[s.n]) ? s.sim[s.n] : DEF[s.n].map(r => r.slice());
                    body = `<div class="row"><span style="font-size:14px;color:var(--soft)">Unknowns</span>${seg('n', [[2, '2'], [3, '3'], [4, '4']], s.n)}</div>
          <div class="card" style="overflow-x:auto"><div class="mgrid" style="grid-template-columns:repeat(${s.n + 1},minmax(56px,1fr));min-width:${(s.n + 1) * 64}px">${VN.slice(0, s.n).concat(['=']).map(h => `<div style="text-align:center;font:600 14px var(--mono);color:var(--soft)">${h}</div>`).join('')}${M.map((r, i) => r.map((v, j) => `<input class="in" data-m="${i},${j}" value="${esc(v)}" aria-label="Row ${i + 1}, ${j < s.n ? VN[j] + ' coefficient' : 'constant'}">`).join('')).join('')}</div></div>
          <p class="note">Each row is one equation, for example 2x + 1y = 5.</p>`;
                } else if (s.tab === 'poly') {
                    const P = s.poly[s.d] = Array.isArray(s.poly[s.d]) ? s.poly[s.d] : PD[s.d].slice();
                    body = `<div class="row"><span style="font-size:14px;color:var(--soft)">Degree</span>${seg('d', [[2, 'ax²+bx+c'], [3, 'ax³+…'], [4, 'ax⁴+…']], s.d)}</div>
          <p style="margin:0;font:500 17px var(--mono)">${polyLabel(s.d)}</p>
          <div class="fl">${P.map((v, i) => `<label class="f">${String.fromCharCode(97 + i)}<input class="in" data-p="${i}" value="${esc(v)}"></label>`).join('')}</div>`;
                } else {
                    body = `<div class="fl" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${fld('Equation', 'sv_eq', s.sv.eq, 'like x^2 = 2')}</div>
          <div class="fl"><label class="f">Solve for<select class="in" id="sv_v"></select></label>${fld('Start near', 'sv_guess', s.sv.guess)}</div>
          <div id="others" class="fl"></div><div class="row"><button class="btn" id="svgo" type="button">Solve</button></div>
          <p class="note">Any equation with one unknown. Other letters use their stored values. The answer is saved to that variable.</p>`;
                }
                root.innerHTML = `<div class="ap">${tabs('tab', [['sim', 'Simultaneous'], ['poly', 'Polynomial'], ['solve', 'Solver']], s.tab)}${body}<div class="scr" id="out" aria-live="polite"></div><div class="card chart" id="ch" style="display:none"></div></div>`;
                if (s.tab === 'solve') solverVars(); else compute();
            };

            function solverVars() {
                const sel = root.querySelector('#sv_v'), oth = root.querySelector('#others');
                let vs = [];
                try {
                    vs = [...new Set(s.sv.eq.split('=').flatMap(p => C.lex(p).filter(t => t.k === 'v').map(t => t.v)))];
                } catch (e) {
                }
                if (!vs.length) vs = ['x'];
                if (!vs.includes(s.sv.v)) s.sv.v = vs.includes('x') ? 'x' : vs[0];
                sel.innerHTML = vs.map(v => `<option ${v === s.sv.v ? 'selected' : ''}>${v}</option>`).join('');
                oth.innerHTML = vs.filter(v => v !== s.sv.v).map(v => `<label class="f">${v} =<input class="in" data-ov="${v}" value="${esc(C.toText(C.fmt(S.vars[v], 'dec')))}"></label>`).join('');
                root.querySelector('#out').innerHTML = '<span class="lbl">Press Solve.</span>';
            }

            function solve() {
                const out = root.querySelector('#out');
                try {
                    root.querySelectorAll('[data-ov]').forEach(i => {
                        try {
                            S.vars[i.dataset.ov] = num(i.value);
                            i.classList.remove('bad');
                        } catch (e) {
                            i.classList.add('bad');
                            throw e;
                        }
                    });
                    const parts = s.sv.eq.split('=');
                    if (parts.length > 2) throw C.E('Use only one “=”');
                    const lf = C.fn(parts[0]), rf = parts.length === 2 ? C.fn(parts[1]) : () => 0;
                    const v = s.sv.v, g = t => {
                        const env = {[v]: t};
                        return lf(env) - rf(env);
                    };
                    const safe = t => {
                        try {
                            const r = g(t);
                            return Number.isFinite(r) ? r : NaN;
                        } catch (e) {
                            return NaN;
                        }
                    };
                    let x = num(s.sv.guess, 0), found = null;
                    for (let it = 0; it < 200; it++) {
                        const gx = safe(x);
                        if (Number.isNaN(gx)) break;
                        if (gx === 0) {
                            found = x;
                            break;
                        }
                        const h = 1e-6 * Math.max(1, Math.abs(x)), dg = (safe(x + h) - safe(x - h)) / (2 * h);
                        if (!Number.isFinite(dg) || dg === 0) break;
                        let step = gx / dg, nx = x - step, k = 0;
                        while (k < 30 && !(Math.abs(safe(nx)) < Math.abs(gx))) {
                            step /= 2;
                            nx = x - step;
                            k++;
                        }
                        if (Math.abs(nx - x) < 1e-15 * Math.max(1, Math.abs(x))) {
                            found = nx;
                            break;
                        }
                        x = nx;
                    }
                    if (found === null || Math.abs(safe(found)) > 1e-8 * Math.max(1, Math.abs(found))) {
                        found = null;
                        const x0 = num(s.sv.guess, 0);
                        outer: for (let k = 0; k < 80; k++) {
                            const r1 = 0.05 * Math.pow(1.35, k), r0 = k ? 0.05 * Math.pow(1.35, k - 1) : 0;
                            for (const sg of [1, -1]) {
                                let a = x0 + sg * r0, b = x0 + sg * r1, fa = safe(a), fb = safe(b);
                                if (Number.isFinite(fa) && Number.isFinite(fb) && fa * fb <= 0) {
                                    for (let it = 0; it < 200; it++) {
                                        const m = (a + b) / 2, fm = safe(m);
                                        if (!Number.isFinite(fm)) break;
                                        if (fa * fm <= 0) {
                                            b = m;
                                            fb = fm;
                                        } else {
                                            a = m;
                                            fa = fm;
                                        }
                                        if (Math.abs(b - a) < 1e-15 * Math.max(1, Math.abs(a))) break;
                                    }
                                    const m = (a + b) / 2;
                                    if (Math.abs(safe(m)) < 1e-6 * Math.max(1, Math.abs(m))) {
                                        found = m;
                                        break outer;
                                    }
                                }
                            }
                        }
                    }
                    if (found === null) throw C.E('No solution found near this start value. Try a different one.');
                    found = C.clean(found, Math.max(1, Math.abs(found)) * 1e3);
                    S.vars[v] = found;
                    ctx.save();
                    out.innerHTML = kv([[v, '<span class="big">' + X(found) + '</span>'], ['L − R', D(C.clean(safe(found), 1e3))]]) + `<div class="lbl" style="margin-top:8px">Saved to ${v}. Change “Start near” to look for other solutions.</div>`;
                } catch (e) {
                    out.innerHTML = errBox(e.calc ? e.message : 'Check the equation');
                }
            }

            function compute() {
                const out = root.querySelector('#out'), ch = root.querySelector('#ch');
                root.querySelectorAll('.in').forEach(i => i.classList.remove('bad'));
                const read = el => {
                    try {
                        return num(el.value);
                    } catch (e) {
                        el.classList.add('bad');
                        throw e;
                    }
                };
                try {
                    if (s.tab === 'sim') {
                        const vals = [...root.querySelectorAll('[data-m]')].map(read), n = s.n;
                        const A = [], b = [];
                        for (let i = 0; i < n; i++) {
                            A.push(vals.slice(i * (n + 1), i * (n + 1) + n));
                            b.push(vals[i * (n + 1) + n]);
                        }
                        const sol = C.solveLinear(A, b);
                        out.innerHTML = kv(sol.map((v, i) => [VN[i], '<span class="big">' + X(v) + '</span>']));
                        ch.style.display = 'none';
                    } else {
                        const co = [...root.querySelectorAll('[data-p]')].map(read);
                        if (co[0] === 0) throw C.E('a can’t be 0 for this degree');
                        const roots = C.polyRoots(co.slice());
                        let rows;
                        if (s.d === 2 && co.every(c => Number.isInteger(c) || C.frac(c))) {
                            const [a, b, c] = co, p = -b / (2 * a), Dd = b * b - 4 * a * c,
                                q = Math.sqrt(Math.abs(Dd)) / (2 * Math.abs(a));
                            const exact = v => {
                                const e = C.exactParts(v);
                                return Number.isInteger(C.clean(v)) || (e && e.k === 'q');
                            };
                            if (Dd >= 0 && exact(p + q) && exact(p - q)) rows = [p + q, p - q].sort((u, w) => w - u).map(v => C.cx(v));
                            else {
                                const qh = X(q), ph = p === 0 ? '' : X(p);
                                const fmtR = sg => Dd >= 0 ? (ph ? ph + (sg > 0 ? ' + ' : ' − ') + qh : (sg > 0 ? '' : '−') + qh) : (ph ? ph + (sg > 0 ? ' + ' : ' − ') : (sg > 0 ? '' : '−')) + (qh === '1' ? '' : qh) + '<i>i</i>';
                                rows = [fmtR(1), fmtR(-1)];
                            }
                            rows = rows.map((r, i) => ['x' + '₁₂'[i], '<span class="big">' + (typeof r === 'string' ? r : rootHtml(r)) + '</span>']);
                            const vx = p, vy = c - b * b / (4 * a);
                            rows.push([a > 0 ? 'Minimum at x' : 'Maximum at x', X(vx)], [a > 0 ? 'Minimum y' : 'Maximum y', X(vy)]);
                        } else rows = roots.map((z, i) => ['x' + '₁₂₃₄'[i], '<span class="big">' + rootHtml(z) + '</span>']);
                        out.innerHTML = kv(rows);
                        const real = roots.filter(z => z.im === 0).map(z => z.re);
                        const lo = Math.min(-1, ...real), hi = Math.max(1, ...real), pad = (hi - lo) * 0.25 + 0.5;
                        const f = x => co.reduce((sum, c) => sum * x + c, 0);
                        const pts = Array.from({length: 241}, (_, k) => {
                            const x = lo - pad + (hi - lo + 2 * pad) * k / 240;
                            return [x, f(x)];
                        });
                        const ys = pts.map(p => p[1]).sort((a, b) => a - b),
                            yr = [ys[Math.floor(ys.length * 0.05)], ys[Math.floor(ys.length * 0.95)]];
                        if (yr[0] > 0) yr[0] = -Math.abs(yr[1]) * 0.2;
                        if (yr[1] < 0) yr[1] = Math.abs(yr[0]) * 0.2;
                        ch.style.display = '';
                        chart(ch, {
                            lines: [{pts}],
                            dots: [{pts: real.map(r => [r, 0]), color: 'var(--acc)'}],
                            yr,
                            label: 'Graph of the polynomial with its real roots'
                        });
                    }
                } catch (e) {
                    out.innerHTML = errBox(e.calc ? e.message : 'Check the coefficients');
                    ch.style.display = 'none';
                }
            }

            root.addEventListener('input', e => {
                const t = e.target;
                if (t.dataset.m) {
                    const [i, j] = t.dataset.m.split(',').map(Number);
                    s.sim[s.n][i][j] = t.value;
                    ctx.save();
                    compute();
                } else if (t.dataset.p) {
                    s.poly[s.d][+t.dataset.p] = t.value;
                    ctx.save();
                    compute();
                } else if (t.id === 'sv_eq') {
                    s.sv.eq = t.value;
                    ctx.save();
                    solverVars();
                    t.focus();
                } else if (t.id === 'sv_guess') {
                    s.sv.guess = t.value;
                    ctx.save();
                }
            });
            root.addEventListener('change', e => {
                if (e.target.id === 'sv_v') {
                    s.sv.v = e.target.value;
                    ctx.save();
                    solverVars();
                }
            });
            root.addEventListener('keydown', e => {
                if (e.key === 'Enter' && s.tab === 'solve' && e.target.closest('input')) solve();
            });
            root.addEventListener('click', e => {
                if (e.target.id === 'svgo') solve();
            });
            onSeg(root, (g, v) => {
                if (g === 'tab') s.tab = v; else s[g] = +v;
                ctx.save();
                draw();
                const b = root.querySelector(`[data-g="${g}"] [data-v="${v}"]`);
                if (b) b.focus();
            });
            draw();
        }
    };

    /* ---------- number line (shared) ---------- */
    function numberLine(el, conds) { // conds: [{op, v}] ; segs drawn per row
        if (!conds.length) {
            el.innerHTML = '';
            return;
        }
        let vals = conds.flatMap(c => (c.seg ? c.seg.filter(Number.isFinite) : [c.v]));
        if (!vals.length) vals = [0];
        let lo = Math.min(...vals), hi = Math.max(...vals);
        const pad = Math.max(1, (hi - lo) * 0.35);
        lo -= pad;
        hi += pad;
        const W = Math.max(300, el.clientWidth || 600), rowH = 40, H = 34 + rowH * conds.length;
        const sx = v => 24 + (v - lo) / (hi - lo) * (W - 48);
        let g = `<line x1="14" x2="${W - 14}" y1="${H - 26}" y2="${H - 26}" stroke="var(--soft)" stroke-width="1.5"/>`;
        niceTicks(lo, hi, Math.max(4, Math.floor(W / 70))).forEach(v => {
            g += `<line x1="${sx(v)}" x2="${sx(v)}" y1="${H - 30}" y2="${H - 22}" stroke="var(--soft)"/><text x="${sx(v)}" y="${H - 6}" text-anchor="middle">${tick(v)}</text>`;
        });
        conds.forEach((c, i) => {
            const y = 18 + i * rowH, col = COL[i % 3], x = sx(c.v), closed = /[≤≥=]/.test(c.op);
            if (c.seg) {
                const a = c.seg[0] === -Infinity ? 10 : sx(c.seg[0]), b = c.seg[1] === Infinity ? W - 10 : sx(c.seg[1]);
                g += `<line x1="${a}" x2="${b}" y1="${y}" y2="${y}" stroke="${col}" stroke-width="5" stroke-linecap="round"/>`;
                if (c.seg[0] === -Infinity) g += `<path d="M${a - 2},${y} l10,-7 v14z" fill="${col}"/>`;
                if (c.seg[1] === Infinity) g += `<path d="M${b + 2},${y} l-10,-7 v14z" fill="${col}"/>`;
                [c.seg[0], c.seg[1]].forEach((p, k) => {
                    if (Number.isFinite(p)) g += `<circle cx="${sx(p)}" cy="${y}" r="7" fill="${c.closed[k] ? col : 'var(--body)'}" stroke="${col}" stroke-width="3"/>`;
                });
                return;
            }
            if (c.op === '=') {
                g += `<circle cx="${x}" cy="${y}" r="7" fill="${col}"/>`;
                return;
            }
            const right = c.op === '>' || c.op === '≥', end = right ? W - 10 : 10;
            g += `<line x1="${x}" x2="${end}" y1="${y}" y2="${y}" stroke="${col}" stroke-width="5" stroke-linecap="round"/><path d="M${end + (right ? 2 : -2)},${y} l${right ? -10 : 10},-7 v14z" fill="${col}"/><circle cx="${x}" cy="${y}" r="7" fill="${closed ? col : 'var(--body)'}" stroke="${col}" stroke-width="3"/>`;
        });
        el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Number line">${g}</svg>`;
    }

    /* ---------- Inequality ---------- */
    const ineqApp = {
        id: 'ineq', name: 'Inequality', glyph: 'x>', color: '#c2255c',
        render(root, ctx) {
            const s = ctx.state;
            if (![2, 3, 4].includes(s.d)) s.d = 2;
            if (!['>', '≥', '<', '≤'].includes(s.op)) s.op = '>';
            if (!s.co || typeof s.co !== 'object') s.co = {};
            const PD = {2: ['1', '-1', '-6'], 3: ['1', '0', '-4', '0'], 4: ['1', '0', '-5', '0', '4']};
            const draw = () => {
                const P = s.co[s.d] = Array.isArray(s.co[s.d]) ? s.co[s.d] : PD[s.d].slice();
                root.innerHTML = `<div class="ap"><div class="row"><span style="font-size:14px;color:var(--soft)">Degree</span>${seg('d', [[2, '2'], [3, '3'], [4, '4']], s.d)}<span style="font-size:14px;color:var(--soft);margin-left:8px">Sign</span>${seg('op', [['>', '>'], ['≥', '≥'], ['<', '<'], ['≤', '≤']], s.op)}</div>
        <p style="margin:0;font:500 17px var(--mono)">${polyLabel(s.d).replace(' = 0', ' ' + s.op + ' 0')}</p>
        <div class="fl">${P.map((v, i) => `<label class="f">${String.fromCharCode(97 + i)}<input class="in" data-p="${i}" value="${esc(v)}"></label>`).join('')}</div>
        <div class="scr" id="out" aria-live="polite"></div><div class="card chart" id="ch"></div></div>`;
                compute();
            };

            function compute() {
                const out = root.querySelector('#out'), ch = root.querySelector('#ch');
                root.querySelectorAll('.in').forEach(i => i.classList.remove('bad'));
                try {
                    const co = [...root.querySelectorAll('[data-p]')].map(el => {
                        try {
                            return num(el.value);
                        } catch (e) {
                            el.classList.add('bad');
                            throw e;
                        }
                    });
                    if (co[0] === 0) throw C.E('a can’t be 0 for this degree');
                    const f = x => co.reduce((sum, c) => sum * x + c, 0);
                    let rs = C.polyRoots(co.slice()).filter(z => z.im === 0).map(z => z.re).sort((a, b) => a - b);
                    rs = rs.filter((r, i) => i === 0 || Math.abs(r - rs[i - 1]) > 1e-9 * Math.max(1, Math.abs(r)));
                    const strict = s.op === '>' || s.op === '<',
                        want = v => (s.op === '>' || s.op === '≥' ? v > 0 : v < 0);
                    const regions = []; // {lo,hi,inc,pt}
                    const pts = [-Infinity, ...rs, Infinity];
                    for (let i = 0; i < pts.length - 1; i++) {
                        const a = pts[i], b = pts[i + 1],
                            mid = a === -Infinity ? (b === Infinity ? 0 : b - 1) : b === Infinity ? a + 1 : (a + b) / 2;
                        regions.push({lo: a, hi: b, inc: want(f(mid))});
                        if (b !== Infinity) regions.push({pt: b, inc: !strict});
                    }
                    const segs = [];
                    let curS = null;
                    regions.forEach(r => {
                        if (r.inc) {
                            if (!curS) curS = r.pt !== undefined ? {lo: r.pt, hi: r.pt, cl: [true, true]} : {
                                lo: r.lo,
                                hi: r.hi,
                                cl: [false, false]
                            };
                            else {
                                if (r.pt !== undefined) {
                                    curS.hi = r.pt;
                                    curS.cl[1] = true;
                                } else {
                                    curS.hi = r.hi;
                                    curS.cl[1] = false;
                                }
                            }
                        } else if (curS) {
                            segs.push(curS);
                            curS = null;
                        }
                    });
                    if (curS) segs.push(curS);
                    const lt = c => (c ? ' ≤ ' : ' < ');
                    let txt;
                    if (!segs.length) txt = ['No solution'];
                    else if (segs.length === 1 && segs[0].lo === -Infinity && segs[0].hi === Infinity) txt = ['All real numbers'];
                    else txt = segs.map(g => g.lo === g.hi ? 'x = ' + X(g.lo) : g.lo === -Infinity ? 'x' + lt(g.cl[1]) + X(g.hi) : g.hi === Infinity ? X(g.lo) + lt(g.cl[0]) + 'x' : X(g.lo) + lt(g.cl[0]) + 'x' + lt(g.cl[1]) + X(g.hi));
                    out.innerHTML = '<div class="lbl">Solution</div>' + txt.map(t => `<div class="big">${t}</div>`).join('');
                    const conds = segs.filter(g => !(g.lo === -Infinity && g.hi === Infinity)).map(g => ({
                        v: Number.isFinite(g.lo) ? g.lo : g.hi,
                        seg: [g.lo, g.hi],
                        closed: g.cl,
                        op: ''
                    }));
                    const all = segs.length === 1 && segs[0].lo === -Infinity && segs[0].hi === Infinity;
                    if (all) numberLine(ch, [{v: 0, seg: [-Infinity, Infinity], closed: [false, false]}]);
                    else if (conds.length) numberLine(ch, conds);
                    else ch.innerHTML = '';
                } catch (e) {
                    out.innerHTML = errBox(e.calc ? e.message : 'Check the coefficients');
                    ch.innerHTML = '';
                }
            }

            root.addEventListener('input', e => {
                if (e.target.dataset.p) {
                    s.co[s.d][+e.target.dataset.p] = e.target.value;
                    ctx.save();
                    compute();
                }
            });
            onSeg(root, (g, v) => {
                s[g] = g === 'd' ? +v : v;
                ctx.save();
                draw();
                const b = root.querySelector(`[data-g="${g}"] [data-v="${v}"]`);
                if (b) b.focus();
            });
            draw();
        }
    };

    /* ---------- Complex ---------- */
    const cxApp = {
        id: 'cplx', name: 'Complex', glyph: 'i', color: '#5f3dc4',
        render(root, ctx) {
            const s = ctx.state;
            root.innerHTML = `<div class="ap"><div class="row"><span style="font-size:14px;color:var(--soft)">Show results as</span>${seg('cx', [['rect', 'a + bi'], ['polar', 'r∠θ']], S.cplx)}<span style="font-size:13px;color:var(--soft)">Angles in ${S.ang === 'deg' ? 'degrees' : S.ang === 'rad' ? 'radians' : 'gradians'}</span></div></div>`;
            const p = exprPanel(root.firstChild, ctx, {
                ph: 'Like (2+3i)(1−i) or 2∠30', hint: 'Type a complex expression and press = or Enter.',
                chips: [['i'], ['∠'], ['abs('], ['arg('], ['Conj('], ['Re('], ['Im('], ['√('], ['^'], ['^2', 'x²'], ['^(-1)', 'x⁻¹'], ['('], [')'], ['π'], ['Ans']],
                run: (x, quiet) => {
                    const v = C.evalComplex(x);
                    if (!quiet) S.cans = v;
                    return v;
                },
                show: v => C.cfmt(v, 'std')
            });
            onSeg(root, (g, v) => {
                S.cplx = v;
                ctx.save();
                root.querySelectorAll('[data-g=cx] button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
                p.paintH();
                if (p.inp.value.trim()) p.go();
            });
        }
    };

    /* ---------- Matrix & Vector ---------- */
    function laApp(kind) {
        const isM = kind === 'm', store = isM ? S.mats : S.vcts, pre = isM ? 'Mat' : 'Vct';
        return {
            id: isM ? 'mat' : 'vct',
            name: isM ? 'Matrix' : 'Vector',
            glyph: isM ? '[ ]' : '→',
            color: isM ? '#364fc7' : '#0b7285',
            render(root, ctx) {
                const s = ctx.state;
                if (!'ABCD'.includes(s.ed) || !s.ed) s.ed = 'A';
                if (isM && !store.A) {
                    store.A = [[2, 1], [1, 3]];
                    store.B = [[1, 0], [4, -2]];
                }
                if (!isM && !store.A) {
                    store.A = [1, 2, 3];
                    store.B = [4, -1, 0];
                }
                root.innerHTML = `<div class="ap"><div class="card"><div class="row" style="margin-bottom:10px">${seg('ed', 'ABCD'.split('').map(k => [k, pre + k + (store[k] ? '' : ' (empty)')]), s.ed)}</div><div id="edb"></div></div><div id="ep"></div></div>`;
                const edb = root.querySelector('#edb');
                const editor = () => {
                    const k = s.ed, m = store[k];
                    const r = isM ? (m ? m.length : 2) : 1, c = isM ? (m ? m[0].length : 2) : (m ? m.length : 3);
                    const cell = (i, j) => m ? (isM ? m[i][j] : m[j]) : 0;
                    edb.innerHTML = `<div class="row" style="margin-bottom:10px">${isM ? `<label class="f" style="width:110px">Rows<select class="in" id="rr">${[1, 2, 3, 4].map(n => `<option ${n === r ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="f" style="width:110px">Columns<select class="in" id="cc">${[1, 2, 3, 4].map(n => `<option ${n === c ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : `<label class="f" style="width:140px">Dimension<select class="in" id="cc">${[2, 3].map(n => `<option ${n === c ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`}
          <button class="btn2" type="button" id="mclr" style="align-self:end">${m ? 'Clear ' + pre + k : 'Create ' + pre + k}</button></div>
          ${m ? `<div class="mgrid" style="grid-template-columns:repeat(${c},minmax(54px,90px))">${Array.from({length: r}, (_, i) => Array.from({length: c}, (_, j) => `<input class="in" data-ij="${i},${j}" value="${esc(C.toText(C.fmt(cell(i, j), 'dec')))}" aria-label="Row ${i + 1} column ${j + 1}">`).join('')).join('')}</div>` : '<p class="note">This one is empty. Create it to enter values.</p>'}`;
                };
                const resize = (r, c) => {
                    const m = store[s.ed];
                    store[s.ed] = isM ? Array.from({length: r}, (_, i) => Array.from({length: c}, (_, j) => (m && m[i] && m[i][j] !== undefined ? m[i][j] : 0))) : Array.from({length: c}, (_, j) => (m && m[j] !== undefined ? m[j] : 0));
                    ctx.save();
                    editor();
                    paintSeg();
                };
                const paintSeg = () => root.querySelectorAll('[data-g=ed] button').forEach(b => {
                    b.textContent = pre + b.dataset.v + (store[b.dataset.v] ? '' : ' (empty)');
                    b.setAttribute('aria-pressed', b.dataset.v === s.ed);
                });
                edb.addEventListener('change', e => {
                    if (e.target.id === 'rr' || e.target.id === 'cc') {
                        const m = store[s.ed];
                        const r = isM ? +(root.querySelector('#rr').value) : 1, c = +root.querySelector('#cc').value;
                        resize(r, c);
                    }
                    const ij = e.target.dataset.ij;
                    if (ij) {
                        const [i, j] = ij.split(',').map(Number);
                        try {
                            const v = num(e.target.value, 0);
                            if (isM) store[s.ed][i][j] = v; else store[s.ed][j] = v;
                            e.target.classList.remove('bad');
                            ctx.save();
                        } catch (er) {
                            e.target.classList.add('bad');
                        }
                    }
                });
                edb.addEventListener('click', e => {
                    if (e.target.id === 'mclr') {
                        if (store[s.ed]) {
                            delete store[s.ed];
                            ctx.save();
                            editor();
                            paintSeg();
                        } else resize(isM ? 2 : 1, isM ? 2 : 3);
                    }
                });
                onSeg(root.querySelector('.card'), (g, v) => {
                    s.ed = v;
                    ctx.save();
                    editor();
                    paintSeg();
                    root.querySelector(`[data-g=ed] [data-v="${v}"]`).focus();
                });
                editor();
                const chips = (isM ? [['MatA'], ['MatB'], ['MatC'], ['MatD'], ['MatAns'], ['det('], ['Trn('], ['^(-1)', 'x⁻¹'], ['^2', 'x²'], ['^3', 'x³'], ['Ref('], ['Rref('], ['Identity('], ['abs(']] : [['VctA'], ['VctB'], ['VctC'], ['VctD'], ['VctAns'], ['DotP('], ['CrossP('], ['Angle('], ['UnitV('], ['abs(']]).concat([['*', '×'], ['+'], ['-', '−'], [','], ['('], [')']]);
                exprPanel(root.querySelector('#ep'), ctx, {
                    ph: isM ? 'Like MatA×MatB or det(MatA)' : 'Like CrossP(VctA,VctB)',
                    hint: 'Build an expression from the chips and press =.',
                    chips,
                    extra: `<div class="row"><span style="font-size:14px;color:var(--soft)">Copy ${pre}Ans to</span>${'ABCD'.split('').map(k => `<button class="btn2" type="button" data-cp="${k}" style="min-height:38px">${pre}${k}</button>`).join('')}</div>`,
                    run: (x, quiet) => {
                        const v = C.evalLA(x);
                        if (!quiet) {
                            if (v.mat) S.mats.Ans = v.mat; else if (v.vec) S.vcts.Ans = v.vec; else S.ans = v;
                        }
                        return v;
                    },
                    show: v => C.mfmt(v, 'std')
                });
                root.addEventListener('click', e => {
                    const k = e.target.dataset.cp;
                    if (!k) return;
                    const a = store.Ans;
                    if (!a) return;
                    store[k] = JSON.parse(JSON.stringify(a));
                    ctx.save();
                    paintSeg();
                    if (s.ed === k) editor();
                    e.target.textContent = 'Copied';
                    setTimeout(() => (e.target.textContent = pre + k), 1000);
                });
            }
        };
    }

    /* ---------- Spreadsheet ---------- */
    const COLS = 'ABCDE', NROW = 45;
    const shiftRefs = (raw, dr) => raw.replace(/(\$?)([A-E])(\$?)(\d{1,2})(?!\d)/g, (m, a, c, b, r) => a + c + b + (b ? r : Math.min(NROW, Math.max(1, +r + dr))));
    const sheetApp = {
        id: 'sheet', name: 'Spreadsheet', glyph: '⊞', color: '#e67700',
        render(root, ctx) {
            const s = ctx.state;
            if (!s.cells || typeof s.cells !== 'object') s.cells = {
                A1: '3',
                A2: '5',
                A3: '8',
                A4: '13',
                B1: '=A1^2',
                B2: '=A2^2',
                B3: '=A3^2',
                B4: '=A4^2',
                C1: '=Sum(A1:A4)',
                C2: '=Mean(B1:B4)'
            };
            if (!/^[A-E]\d{1,2}$/.test(s.sel || '')) s.sel = 'A1';
            root.innerHTML = `<div class="ap"><div class="row" style="flex-wrap:nowrap"><b id="sn" style="font:600 16px var(--mono);min-width:2.6em">${s.sel}</b><input class="in" id="fb" placeholder="Number, or a formula like =A1*2 or =Sum(A1:A5)" autocomplete="off" spellcheck="false" style="flex:1"><button class="btn" type="button" id="ok">Enter</button></div>
      <div class="row"><button class="btn2" type="button" id="fill">Fill down to row…</button><input class="in" id="fillN" value="10" style="width:5.5em" aria-label="Fill down to row"><button class="btn2" type="button" id="cl1">Clear cell</button><button class="btn2" type="button" id="clA">Clear all</button></div>
      <div class="scr" id="cv" style="padding:10px 14px"></div>
      <div class="tscr card" style="padding:0;max-height:480px"><div class="ss" id="grid"></div></div>
      <p class="note">Formulas start with “=”. Use $ to keep a reference fixed when filling (like $A$1). Functions: Sum, Mean, Min, Max and everything in Calculate.</p></div>`;
            const $ = q => root.querySelector(q), grid = $('#grid'), fb = $('#fb');
            let calc;

            function evaluator() {
                const memo = {}, stack = new Set();
                const val = ref => {
                    if (ref in memo) {
                        if (memo[ref] instanceof Error) throw memo[ref];
                        return memo[ref];
                    }
                    if (stack.has(ref)) throw C.E('Circular reference');
                    const raw = (s.cells[ref] || '').trim();
                    if (!raw) return 0;
                    stack.add(ref);
                    try {
                        let src = raw[0] === '=' ? raw.slice(1) : raw;
                        src = src.replace(/\$?([A-E])\$?(\d{1,2})\s*:\s*\$?([A-E])\$?(\d{1,2})/g, (m, c1, r1, c2, r2) => {
                            const a = COLS.indexOf(c1), b = COLS.indexOf(c2), out = [];
                            for (let c = Math.min(a, b); c <= Math.max(a, b); c++) for (let r = Math.min(+r1, +r2); r <= Math.max(+r1, +r2); r++) {
                                const k = COLS[c] + r;
                                if ((s.cells[k] || '').trim()) out.push('(' + C.plain(val(k)) + ')');
                            }
                            return out.join(',');
                        });
                        src = src.replace(/\$?([A-E])\$?(\d{1,2})(?!\d)/g, (m, c, r) => {
                            if (+r < 1 || +r > NROW) throw C.E(c + r + ' is outside the sheet');
                            return '(' + C.plain(val(c + r)) + ')';
                        });
                        const v = C.evaluate(src);
                        if (typeof v !== 'number') throw C.E('A cell holds one number');
                        memo[ref] = v;
                        return v;
                    } catch (e) {
                        memo[ref] = e;
                        throw e;
                    } finally {
                        stack.delete(ref);
                    }
                };
                return ref => {
                    try {
                        return {v: val(ref)};
                    } catch (e) {
                        return {e: e.calc ? e.message : 'Check the formula'};
                    }
                };
            }

            function paint() {
                calc = evaluator();
                let h = '<div class="h"></div>' + [...COLS].map(c => `<div class="h">${c}</div>`).join('');
                for (let r = 1; r <= NROW; r++) {
                    h += `<div class="h">${r}</div>`;
                    for (const c of COLS) {
                        const k = c + r, raw = (s.cells[k] || '').trim();
                        let t = '', cls = '';
                        if (raw) {
                            const o = calc(k);
                            if (o.e) {
                                t = 'ERROR';
                                cls = 'e';
                            } else t = C.toText(C.decHtml(o.v));
                        }
                        h += `<button type="button" data-k="${k}" class="${cls}${k === s.sel ? ' sel' : ''}" aria-label="${k} ${esc(t)}">${esc(t)}</button>`;
                    }
                }
                grid.innerHTML = h;
                showSel();
            }

            function showSel() {
                $('#sn').textContent = s.sel;
                fb.value = s.cells[s.sel] || '';
                grid.querySelectorAll('.sel').forEach(b => b.classList.remove('sel'));
                const b = grid.querySelector(`[data-k="${s.sel}"]`);
                if (b) b.classList.add('sel');
                const raw = (s.cells[s.sel] || '').trim(), o = raw ? calc(s.sel) : null;
                $('#cv').innerHTML = '<span class="lbl">' + s.sel + ' = </span>' + (!o ? '<span class="lbl">empty</span>' : o.e ? errBox(o.e) : '<span class="big">' + X(o.v) + '</span>');
            }

            const select = (k, focusCell) => {
                s.sel = k;
                ctx.save();
                showSel();
                if (focusCell) {
                    const b = grid.querySelector(`[data-k="${k}"]`);
                    if (b) {
                        b.focus();
                        b.scrollIntoView({block: 'nearest', inline: 'nearest'});
                    }
                }
            };
            const commit = () => {
                const v = fb.value.trim();
                if (v) s.cells[s.sel] = v; else delete s.cells[s.sel];
                ctx.save();
                paint();
            };
            const moveSel = (dc, dr) => {
                const c = Math.min(4, Math.max(0, COLS.indexOf(s.sel[0]) + dc)),
                    r = Math.min(NROW, Math.max(1, +s.sel.slice(1) + dr));
                select(COLS[c] + r, true);
            };
            grid.addEventListener('click', e => {
                const b = e.target.closest('[data-k]');
                if (b) select(b.dataset.k);
            });
            grid.addEventListener('dblclick', () => fb.focus());
            grid.addEventListener('keydown', e => {
                const m = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]}[e.key];
                if (m) {
                    e.preventDefault();
                    moveSel(...m);
                    return;
                }
                if (e.key === 'Enter') {
                    e.preventDefault();
                    fb.focus();
                    return;
                }
                if (e.key === 'Delete' || e.key === 'Backspace') {
                    e.preventDefault();
                    delete s.cells[s.sel];
                    ctx.save();
                    paint();
                    select(s.sel, true);
                    return;
                }
                if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
                    e.preventDefault();
                    fb.value = e.key;
                    fb.focus();
                }
            });
            fb.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    commit();
                    moveSel(0, 1);
                }
                if (e.key === 'Escape') {
                    showSel();
                    select(s.sel, true);
                }
            });
            $('#ok').addEventListener('click', () => {
                commit();
                moveSel(0, 1);
            });
            $('#cl1').addEventListener('click', () => {
                delete s.cells[s.sel];
                ctx.save();
                paint();
            });
            $('#clA').addEventListener('click', e => {
                if (e.target.dataset.arm) {
                    s.cells = {};
                    ctx.save();
                    paint();
                    e.target.textContent = 'Clear all';
                    delete e.target.dataset.arm;
                } else {
                    e.target.dataset.arm = 1;
                    e.target.textContent = 'Tap again to clear every cell';
                    setTimeout(() => {
                        e.target.textContent = 'Clear all';
                        delete e.target.dataset.arm;
                    }, 3000);
                }
            });
            $('#fill').addEventListener('click', () => {
                const raw = s.cells[s.sel];
                if (!raw) return;
                const r0 = +s.sel.slice(1), to = Math.min(NROW, parseInt($('#fillN').value, 10) || r0);
                for (let r = r0 + 1; r <= to; r++) s.cells[s.sel[0] + r] = raw.trim()[0] === '=' ? shiftRefs(raw, r - r0) : raw;
                ctx.save();
                paint();
            });
            paint();
        }
    };

    /* ---------- Ratio ---------- */
    const ratioApp = {
        id: 'ratio', name: 'Ratio', glyph: 'a:b', color: '#a61e4d',
        render(root, ctx) {
            const s = ctx.state;
            if (!['1', '2'].includes(s.t)) s.t = '1';
            if (!s.v || typeof s.v !== 'object') s.v = {a: '2', b: '3', c: '8', d: '12'};
            const draw = () => {
                const f = s.t === '1' ? [['a', 'A'], ['b', 'B'], ['d', 'D']] : [['a', 'A'], ['b', 'B'], ['c', 'C']];
                root.innerHTML = `<div class="ap">${seg('t', [['1', 'A : B = X : D'], ['2', 'A : B = C : X']], s.t)}<div class="fl">${f.map(([k, l]) => fld(l, 'r_' + k, s.v[k])).join('')}</div><div class="scr" id="out" aria-live="polite"></div></div>`;
                compute();
            };

            function compute() {
                const out = root.querySelector('#out');
                try {
                    const a = num(s.v.a), b = num(s.v.b), o = s.t === '1' ? num(s.v.d) : num(s.v.c);
                    if (a === 0 || b === 0) throw C.E('A and B can’t be 0');
                    const x = s.t === '1' ? a * o / b : b * o / a;
                    out.innerHTML = `<div class="lbl">X</div><div class="big">${X(x)}</div><div class="lbl" style="margin-top:8px">${s.t === '1' ? `${D(a)} : ${D(b)} = ${C.toText(X(x))} : ${D(o)}` : `${D(a)} : ${D(b)} = ${D(o)} : ${C.toText(X(x))}`}</div>`;
                } catch (e) {
                    out.innerHTML = errBox(e.calc ? e.message : 'Check the values');
                }
            }

            root.addEventListener('input', e => {
                if (e.target.id && e.target.id.startsWith('r_')) {
                    s.v[e.target.id.slice(2)] = e.target.value;
                    ctx.save();
                    compute();
                }
            });
            onSeg(root, (g, v) => {
                s.t = v;
                ctx.save();
                draw();
                root.querySelector(`[data-g=t] [data-v="${v}"]`).focus();
            });
            draw();
        }
    };

    /* ---------- Math Box ---------- */
    const PIPS = {1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]};
    const die = n => `<span class="die" aria-label="${n}">${Array.from({length: 9}, (_, i) => `<i class="${PIPS[n].includes(i) ? 'p' : ''}"></i>`).join('')}</span>`;

    function sumDist(n) {
        let d = [1];
        for (let k = 0; k < n; k++) {
            const nd = new Array(d.length + 6).fill(0);
            d.forEach((p, i) => {
                for (let f = 1; f <= 6; f++) nd[i + f] += p / 6;
            });
            d = nd;
        }
        return d;
    }

    const mathboxApp = {
        id: 'box', name: 'Math Box', glyph: '⚂', color: '#f08c00',
        render(root, ctx) {
            const s = ctx.state;
            if (!['dice', 'coin', 'line', 'circle'].includes(s.tab)) s.tab = 'dice';
            if (!s.d || typeof s.d !== 'object') s.d = {n: 2, trials: '60'};
            if (!s.c || typeof s.c !== 'object') s.c = {n: 1, trials: '50'};
            if (!Array.isArray(s.nl)) s.nl = [{op: '>', v: '2'}, {op: '≤', v: '5'}, {op: '=', v: ''}];
            if (!s.ci || typeof s.ci !== 'object') s.ci = {mode: 'unit', a: '30', t: '3:00'};
            let last = null;
            const draw = () => {
                let body = '';
                if (s.tab === 'dice' || s.tab === 'coin') {
                    const o = s.tab === 'dice' ? s.d : s.c;
                    body = `<div class="row"><span style="font-size:14px;color:var(--soft)">${s.tab === 'dice' ? 'Dice' : 'Coins'}</span>${seg('n', [[1, '1'], [2, '2'], [3, '3']], o.n)}<label class="f" style="width:120px">Trials<input class="in" id="tr" value="${esc(o.trials)}" inputmode="numeric"></label><button class="btn" type="button" id="go" style="align-self:end">${s.tab === 'dice' ? 'Roll' : 'Toss'}</button></div>
          <div id="res"><p class="note">${s.tab === 'dice' ? 'Roll the dice to see how often each total comes up, next to the theoretical probability.' : 'Toss the coins to see how often each number of heads comes up.'}</p></div>`;
                } else if (s.tab === 'line') {
                    body = `<p class="note">Draw up to three conditions on one number line.</p>${s.nl.map((c, i) => `<div class="row"><span style="font:600 15px var(--mono);color:${COL[i]};width:1.2em">●</span><span style="font:500 16px var(--mono)">x</span><select class="in" data-nop="${i}" style="width:5em">${['<', '≤', '>', '≥', '='].map(o => `<option ${o === c.op ? 'selected' : ''}>${o}</option>`).join('')}</select><input class="in" data-nv="${i}" value="${esc(c.v)}" placeholder="value" style="flex:1;max-width:14em"></div>`).join('')}<div class="card chart" id="nl"></div>`;
                } else {
                    body = `${seg('mode', [['unit', 'Unit circle'], ['half', 'Half circle'], ['clock', 'Clock']], s.ci.mode)}
          ${s.ci.mode === 'clock' ? fld('Time (h:mm)', 'ct', s.ci.t) : `<div class="row">${fld('Angle (' + (S.ang === 'deg' ? 'degrees' : S.ang === 'rad' ? 'radians' : 'gradians') + ')', 'ca', s.ci.a)}<input type="range" id="cr" min="${s.ci.mode === 'half' ? 0 : -360}" max="${s.ci.mode === 'half' ? 180 : 360}" step="1" style="flex:1;min-width:160px;accent-color:var(--op)" aria-label="Angle in degrees"></div>`}
          <div class="row" style="align-items:flex-start;gap:16px"><div class="card" id="cv" style="flex:1 1 280px;max-width:380px"></div><div class="scr" id="cout" style="flex:1 1 220px"></div></div>`;
                }
                root.innerHTML = `<div class="ap">${tabs('tab', [['dice', 'Dice roll'], ['coin', 'Coin toss'], ['line', 'Number line'], ['circle', 'Circle']], s.tab)}${body}</div>`;
                if (s.tab === 'line') lineDraw();
                if (s.tab === 'circle') circDraw();
                if ((s.tab === 'dice' || s.tab === 'coin') && last && last.tab === s.tab) showSim(last);
            };

            function simulate() {
                const dice = s.tab === 'dice', o = dice ? s.d : s.c, inp = root.querySelector('#tr');
                let T = parseInt(o.trials, 10);
                if (!(T >= 1 && T <= 1000)) {
                    inp.classList.add('bad');
                    root.querySelector('#res').innerHTML = '<div class="scr">' + errBox('Trials must be a whole number from 1 to 1000') + '</div>';
                    return;
                }
                inp.classList.remove('bad');
                const trials = Array.from({length: T}, () => Array.from({length: o.n}, () => (dice ? 1 + Math.floor(Math.random() * 6) : Math.random() < 0.5 ? 1 : 0)));
                last = {tab: s.tab, n: o.n, trials};
                showSim(last);
            }

            function showSim(L) {
                const dice = L.tab === 'dice', T = L.trials.length, n = L.n;
                const key = t => t.reduce((a, b) => a + b, 0);
                const lo = dice ? n : 0, hi = dice ? 6 * n : n, cnt = {};
                L.trials.forEach(t => {
                    const k = key(t);
                    cnt[k] = (cnt[k] || 0) + 1;
                });
                const th = dice ? sumDist(n) : null;
                const theo = k => (dice ? th[k] || 0 : C.P.binPmf(k, n, 0.5));
                const ks = Array.from({length: hi - lo + 1}, (_, i) => lo + i);
                const lt = L.trials[T - 1];
                const faces = dice ? lt.map(die).join(' ') : lt.map(h => `<span class="coin ${h ? '' : 't'}">${h ? 'H' : 'T'}</span>`).join(' ');
                const res = root.querySelector('#res');
                if (!res) return;
                res.innerHTML = `<div class="row" style="gap:16px;align-items:center"><div class="row">${faces}</div><span class="note" style="font-size:14px;color:var(--soft)">Last of ${T} ${dice ? 'rolls' : 'tosses'}</span></div>
        <div class="card chart" id="sc" style="margin-top:12px"></div><p class="note" style="font-size:13px;color:var(--soft);margin:4px 0 0">Bars: relative frequency from your trials. Dots: theoretical probability.</p>
        <div class="row" style="align-items:flex-start;gap:14px;margin-top:12px"><div class="scr" style="flex:1 1 260px"><table class="res-t"><tr><th>${dice ? 'Total' : 'Heads'}</th><th>Count</th><th>Rel. freq.</th><th>Theory</th></tr>${ks.map(k => `<tr><td>${k}</td><td>${cnt[k] || 0}</td><td>${D((cnt[k] || 0) / T)}</td><td>${X(theo(k))}</td></tr>`).join('')}</table></div>
        <div class="tscr scr" style="flex:1 1 200px;max-height:300px"><table class="res-t"><tr><th>#</th><th>${dice ? 'Dice' : 'Coins'}</th><th>${dice ? 'Total' : 'Heads'}</th></tr>${L.trials.map((t, i) => `<tr><td>${i + 1}</td><td>${dice ? t.join(' ') : t.map(h => (h ? 'H' : 'T')).join(' ')}</td><td>${key(t)}</td></tr>`).join('')}</table></div></div>`;
                chart(res.querySelector('#sc'), {
                    bars: {pts: ks.map(k => [k, (cnt[k] || 0) / T])},
                    dots: [{pts: ks.map(k => [k, theo(k)]), color: 'var(--acc)', r: 4}],
                    label: 'Relative frequency compared with theoretical probability'
                });
            }

            function lineDraw() {
                const conds = [];
                s.nl.forEach((c, i) => {
                    const el = root.querySelector(`[data-nv="${i}"]`);
                    el.classList.remove('bad');
                    if (!c.v.trim()) return;
                    try {
                        conds.push({op: c.op, v: num(c.v)});
                    } catch (e) {
                        el.classList.add('bad');
                    }
                });
                const nl = root.querySelector('#nl');
                if (!conds.length) {
                    nl.innerHTML = '<p class="note" style="padding:8px">Enter a value to draw it.</p>';
                    return;
                }
                numberLine(nl, conds);
            }

            function circDraw() {
                const cv = root.querySelector('#cv'), out = root.querySelector('#cout'), W = 320,
                    Hh = s.ci.mode === 'half' ? 190 : 320, cx = 160, cy = s.ci.mode === 'half' ? 170 : 160, R = 130;
                try {
                    if (s.ci.mode === 'clock') {
                        const m = /^\s*(\d{1,2})\s*[:.]\s*(\d{1,2})\s*$/.exec(s.ci.t);
                        if (!m || +m[1] > 23 || +m[2] > 59) throw C.E('Type a time like 3:15');
                        const h = +m[1] % 12, mi = +m[2], ha = h * 30 + mi * 0.5, ma = mi * 6;
                        let between = Math.abs(ha - ma);
                        if (between > 180) between = 360 - between;
                        const P = (a, r) => [cx + r * Math.sin(a * Math.PI / 180), cy - r * Math.cos(a * Math.PI / 180)];
                        let g = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="var(--kn)" stroke="var(--ink)" stroke-width="3"/>`;
                        for (let k = 0; k < 60; k++) {
                            const [x1, y1] = P(k * 6, R - (k % 5 ? 6 : 14)), [x2, y2] = P(k * 6, R - 2);
                            g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--ink)" stroke-width="${k % 5 ? 1 : 3}"/>`;
                        }
                        for (let k = 1; k <= 12; k++) {
                            const [x, y] = P(k * 30, R - 30);
                            g += `<text x="${x}" y="${y + 6}" text-anchor="middle" style="font:600 17px Sora;fill:var(--ink)">${k}</text>`;
                        }
                        const a0 = Math.min(ha, ma), a1 = Math.max(ha, ma),
                            big = a1 - a0 > 180, [sx, sy] = P(big ? a1 : a0, 40), [ex, ey] = P(big ? a0 + 360 : a1, 40);
                        g += `<path d="M${cx},${cy} L${sx},${sy} A40,40 0 0 1 ${ex},${ey} Z" fill="var(--acc)" opacity=".3"/>`;
                        const [hx, hy] = P(ha, 70), [mx, my] = P(ma, 105);
                        g += `<line x1="${cx}" y1="${cy}" x2="${hx}" y2="${hy}" stroke="var(--ink)" stroke-width="7" stroke-linecap="round"/><line x1="${cx}" y1="${cy}" x2="${mx}" y2="${my}" stroke="var(--op)" stroke-width="4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="6" fill="var(--acc)"/>`;
                        cv.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Clock face">${g}</svg>`;
                        out.innerHTML = kv([['Hour hand', D(ha) + '°'], ['Minute hand', D(ma) + '°'], ['Angle between', '<span class="big">' + D(between) + '°</span>']]) + '<div class="lbl" style="margin-top:6px">Angles measured clockwise from 12.</div>';
                        return;
                    }
                    const a = num(s.ci.a), rad = C.toR(a), deg = rad * 180 / Math.PI;
                    if (s.ci.mode === 'half' && (deg < 0 || deg > 180)) throw C.E('Half circle angles go from 0° to 180°');
                    const rr = root.querySelector('#cr');
                    if (rr && document.activeElement !== rr) rr.value = Math.round(deg);
                    const px = cx + R * Math.cos(rad), py = cy - R * Math.sin(rad);
                    let g = s.ci.mode === 'half' ? `<path d="M${cx - R},${cy} A${R},${R} 0 0 1 ${cx + R},${cy} Z" fill="var(--kn)" stroke="var(--ink)" stroke-width="2"/>` : `<circle cx="${cx}" cy="${cy}" r="${R}" fill="var(--kn)" stroke="var(--ink)" stroke-width="2"/>`;
                    g += `<line x1="${cx - R - 12}" x2="${cx + R + 12}" y1="${cy}" y2="${cy}" stroke="var(--soft)"/>` + (s.ci.mode === 'unit' ? `<line x1="${cx}" x2="${cx}" y1="${cy - R - 12}" y2="${cy + R + 12}" stroke="var(--soft)"/>` : '');
                    if (s.ci.mode === 'half') for (let k = 0; k <= 180; k += 10) {
                        const t = k * Math.PI / 180, r1 = k % 30 ? R - 8 : R - 16;
                        g += `<line x1="${cx + r1 * Math.cos(t)}" y1="${cy - r1 * Math.sin(t)}" x2="${cx + R * Math.cos(t)}" y2="${cy - R * Math.sin(t)}" stroke="var(--ink)"/>` + (k % 30 ? '' : `<text x="${cx + (R - 30) * Math.cos(t)}" y="${cy - (R - 30) * Math.sin(t) + 4}" text-anchor="middle">${k}</text>`);
                    }
                    const nr = ((deg % 360) + 360) % 360, sweep = Math.abs(deg) > 359.99 ? 359.99 : Math.abs(deg),
                        ar = 30, ex = cx + ar * Math.cos(rad), ey = cy - ar * Math.sin(rad);
                    g += `<path d="M${cx + ar},${cy} A${ar},${ar} 0 ${sweep > 180 ? 1 : 0} ${deg >= 0 ? 0 : 1} ${ex},${ey}" fill="none" stroke="var(--acc)" stroke-width="3"/>`;
                    if (s.ci.mode === 'unit') g += `<line x1="${px}" y1="${py}" x2="${px}" y2="${cy}" stroke="var(--acc)" stroke-width="3" stroke-dasharray="5 4"/><line x1="${cx}" y1="${cy}" x2="${px}" y2="${cy}" stroke="#12a594" stroke-width="4"/>`;
                    g += `<line x1="${cx}" y1="${cy}" x2="${px}" y2="${py}" stroke="var(--op)" stroke-width="3.5"/><circle cx="${px}" cy="${py}" r="7" fill="var(--op)" stroke="var(--body)" stroke-width="2"/>`;
                    if (s.ci.mode === 'unit') g += `<text x="${cx + R + 4}" y="${cy - 6}">1</text><text x="${cx + 4}" y="${cy - R - 4}">1</text>`;
                    cv.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Angle on a circle">${g}</svg>`;
                    const sn = C.clean(Math.sin(rad)), cs = C.clean(Math.cos(rad)),
                        tn = Math.abs(cs) < 1e-13 ? null : C.clean(Math.tan(rad));
                    out.innerHTML = kv([['Angle', X(a) + (S.ang === 'deg' ? '°' : S.ang === 'gra' ? 'ᵍ' : ' rad')], ['<span style="color:#12a594">cos θ</span>', X(cs)], ['<span style="color:var(--acc)">sin θ</span>', X(sn)], ['tan θ', tn === null ? 'undefined' : X(tn)], ['Point', '(' + X(cs) + ', ' + X(sn) + ')']]) + (s.ci.mode === 'unit' && Math.abs(deg) >= 360 ? `<div class="lbl" style="margin-top:6px">Same position as ${D(nr)}°.</div>` : '');
                } catch (e) {
                    out.innerHTML = errBox(e.calc ? e.message : 'Check the value');
                }
            }

            root.addEventListener('input', e => {
                const t = e.target;
                if (t.id === 'tr') (s.tab === 'dice' ? s.d : s.c).trials = t.value;
                else if (t.dataset.nv !== undefined) {
                    s.nl[+t.dataset.nv].v = t.value;
                    lineDraw();
                } else if (t.id === 'ca') {
                    s.ci.a = t.value;
                    circDraw();
                } else if (t.id === 'ct') {
                    s.ci.t = t.value;
                    circDraw();
                } else if (t.id === 'cr') {
                    const r = +t.value * Math.PI / 180;
                    s.ci.a = C.toText(C.fmt(parseFloat(C.fromR(r).toPrecision(10)), 'dec'));
                    root.querySelector('#ca').value = s.ci.a;
                    circDraw();
                } else return;
                ctx.save();
            });
            root.addEventListener('change', e => {
                if (e.target.dataset.nop !== undefined) {
                    s.nl[+e.target.dataset.nop].op = e.target.value;
                    ctx.save();
                    lineDraw();
                }
            });
            root.addEventListener('click', e => {
                if (e.target.id === 'go') simulate();
            });
            root.addEventListener('keydown', e => {
                if (e.key === 'Enter' && e.target.id === 'tr') simulate();
            });
            onSeg(root, (g, v) => {
                if (g === 'tab') s.tab = v; else if (g === 'n') (s.tab === 'dice' ? s.d : s.c).n = +v; else if (g === 'mode') s.ci.mode = v;
                if (g === 'mode' && v === 'half') {
                    try {
                        const d = C.toR(num(s.ci.a)) * 180 / Math.PI;
                        if (d < 0 || d > 180) s.ci.a = C.toText(C.fmt(C.fromR(Math.PI / 6), 'dec'));
                    } catch (er) {
                    }
                }
                if (g === 'n') last = null;
                ctx.save();
                draw();
                const b = root.querySelector(`[data-g="${g}"] [data-v="${v}"]`);
                if (b) b.focus();
            });
            draw();
        }
    };

    /* ---------- Base-N ---------- */
    const BASES = {dec: 10, hex: 16, bin: 2, oct: 8};
    const DIG = {10: /[0-9]/, 16: /[0-9A-F]/, 2: /[01]/, 8: /[0-7]/};
    const BNAME = {10: 'decimal', 16: 'hexadecimal', 2: 'binary', 8: 'octal'};
    const w32 = x => {
        x = Math.trunc(x);
        x = ((x % 4294967296) + 4294967296) % 4294967296;
        return x >= 2147483648 ? x - 4294967296 : x;
    };

    function baseEval(src, base) {
        const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
        const tk = [];
        let i = 0, m;
        while (i < s.length) {
            const r = s.slice(i), c = s[i];
            if (c === ' ') {
                i++;
                continue;
            }
            if ((m = /^(xnor|xor|and|or|Not|Neg)/.exec(r))) {
                tk.push({k: m[1]});
                i += m[1].length;
                continue;
            }
            if ((m = /^([dhbo])([0-9A-F]+)/.exec(r))) {
                const b = {d: 10, h: 16, b: 2, o: 8}[m[1]];
                if (![...m[2]].every(ch => DIG[b].test(ch))) throw C.E('“' + m[2] + '” isn’t a valid ' + BNAME[b] + ' number');
                tk.push({k: 'n', v: parseInt(m[2], b)});
                i += m[0].length;
                continue;
            }
            if ((m = /^[0-9A-F]+/.exec(r))) {
                const bad = [...m[0]].find(ch => !DIG[base].test(ch));
                if (bad) throw C.E('“' + bad + '” isn’t a ' + BNAME[base] + ' digit');
                tk.push({k: 'n', v: parseInt(m[0], base)});
                i += m[0].length;
                continue;
            }
            if ('+-*/()'.includes(c)) {
                tk.push({k: c});
                i++;
                continue;
            }
            throw C.E('Unexpected “' + c + '”');
        }
        if (!tk.length) throw C.E('Type an expression first');
        let p = 0;
        const is = (...k) => tk[p] && k.includes(tk[p].k), nx = () => tk[p++];
        const lor = () => {
            let a = land();
            while (is('or', 'xor', 'xnor')) {
                const o = nx().k, b = land();
                a = w32(o === 'or' ? a | b : o === 'xor' ? a ^ b : ~(a ^ b));
            }
            return a;
        };
        const land = () => {
            let a = add();
            while (is('and')) {
                nx();
                a = w32(a & add());
            }
            return a;
        };
        const add = () => {
            let a = mul();
            while (is('+', '-')) {
                const o = nx().k, b = mul();
                a = w32(o === '+' ? a + b : a - b);
            }
            return a;
        };
        const mul = () => {
            let a = un();
            while (is('*', '/')) {
                const o = nx().k, b = un();
                if (o === '/' && b === 0) throw C.E('Can’t divide by zero');
                a = w32(o === '*' ? Number(BigInt(a) * BigInt(b) % 4294967296n) : a / b);
            }
            return a;
        };
        const un = () => {
            if (is('-')) {
                nx();
                return w32(-un());
            }
            if (is('Not', 'Neg')) {
                const o = nx().k;
                if (!is('(')) throw C.E(o + ' needs brackets, like ' + o + '(5)');
                const v = prim();
                return w32(o === 'Not' ? ~v : -v);
            }
            return prim();
        };
        const prim = () => {
            const t = nx();
            if (!t) throw C.E('The expression isn’t finished');
            if (t.k === 'n') {
                if (t.v > 4294967295) throw C.E('Number is larger than 32 bits');
                return w32(t.v);
            }
            if (t.k === '(') {
                const v = lor();
                if (is(')')) nx();
                return v;
            }
            throw C.E('Unexpected “' + t.k + '”');
        };
        const v = lor();
        if (p < tk.length) throw C.E('Unexpected “' + tk[p].k + '”');
        return v;
    }

    const bstr = (v, b) => {
        if (b === 10) return String(v);
        const s = (v >>> 0).toString(b).toUpperCase();
        return b === 2 ? s.replace(/\B(?=(\d{4})+(?!\d))/g, ' ') : s;
    };
    const basenApp = {
        id: 'basen', name: 'Base-N', glyph: '0x', color: '#495057',
        render(root, ctx) {
            const s = ctx.state;
            if (!BASES[s.base]) s.base = 'dec';
            if (!Array.isArray(s.hist)) s.hist = [];
            root.innerHTML = `<div class="ap"><div class="row"><span style="font-size:14px;color:var(--soft)">Input base</span>${seg('b', [['dec', 'DEC'], ['hex', 'HEX'], ['bin', 'BIN'], ['oct', 'OCT']], s.base)}</div>
      <div class="row" style="flex-wrap:nowrap"><input class="in" id="be" value="${esc(s.last || '')}" placeholder="Like 1010 and 0110" autocomplete="off" spellcheck="false" style="flex:1"><button class="btn" id="bg" type="button">=</button></div>
      <div class="chips" id="bc">${['A', 'B', 'C', 'D', 'E', 'F'].map(d => `<button type="button" data-c="${d}" class="hx">${d}</button>`).join('')}${[[' and ', 'and'], [' or ', 'or'], [' xor ', 'xor'], [' xnor ', 'xnor'], ['Not(', 'Not'], ['Neg(', 'Neg'], ['+'], ['-', '−'], ['*', '×'], ['/', '÷'], ['('], [')'], ['d', 'd (dec)'], ['h', 'h (hex)'], ['b', 'b (bin)'], ['o', 'o (oct)']].map(c => `<button type="button" data-c="${c[0]}">${c[1] || c[0]}</button>`).join('')}</div>
      <div class="scr" id="bo" aria-live="polite"><span class="lbl">Calculations use 32-bit whole numbers. Prefix a number with d, h, b or o to type it in another base.</span></div>
      <div><h3 style="margin-bottom:6px">History</h3><ul class="cl" id="bh"></ul></div></div>`;
            const inp = root.querySelector('#be'), out = root.querySelector('#bo'), bh = root.querySelector('#bh');
            const paintChips = () => root.querySelectorAll('.hx').forEach(b => {
                b.disabled = s.base !== 'hex';
                b.style.opacity = s.base === 'hex' ? 1 : 0.35;
            });
            const show = v => kv([['DEC', bstr(v, 10)], ['HEX', bstr(v, 16)], ['BIN', bstr(v, 2)], ['OCT', bstr(v, 8)]].map(([k, x]) => [k + (BASES[s.base] === BASES[k.toLowerCase()] ? ' ●' : ''), `<span style="overflow-wrap:anywhere">${x}</span>`]));
            const paintH = () => {
                bh.innerHTML = s.hist.length ? s.hist.map((h, i) => `<li><button type="button" data-h="${i}" style="grid-template-columns:1fr auto"><span class="s">${esc(h.x)} <small style="color:var(--soft)">(${h.b.toUpperCase()})</small></span><span>${esc(bstr(h.v, BASES[s.base]))}</span></button></li>`).join('') : '<li class="empty" style="padding:4px 0">Results you calculate appear here.</li>';
            };
            const go = () => {
                const x = inp.value.trim();
                if (!x) return;
                try {
                    const v = baseEval(x, BASES[s.base]);
                    out.innerHTML = show(v);
                    s.last = x;
                    if (!s.hist.length || s.hist[0].x !== x) s.hist.unshift({x, b: s.base, v});
                    s.hist = s.hist.slice(0, 20);
                    ctx.save();
                    paintH();
                } catch (e) {
                    out.innerHTML = errBox(e.calc ? e.message : 'Check the expression');
                }
            };
            root.querySelector('#bg').addEventListener('click', go);
            inp.addEventListener('keydown', e => {
                if (e.key === 'Enter') go();
            });
            root.querySelector('#bc').addEventListener('click', e => {
                const b = e.target.closest('[data-c]');
                if (b && !b.disabled) insertAt(inp, b.dataset.c);
            });
            bh.addEventListener('click', e => {
                const b = e.target.closest('[data-h]');
                if (!b) return;
                const h = s.hist[+b.dataset.h];
                s.base = h.b;
                inp.value = h.x;
                root.querySelectorAll('[data-g=b] button').forEach(q => q.setAttribute('aria-pressed', q.dataset.v === s.base));
                paintChips();
                go();
            });
            onSeg(root, (g, v) => {
                // convert the last result into the new base so the input stays meaningful
                let cur = null;
                try {
                    cur = inp.value.trim() ? baseEval(inp.value, BASES[s.base]) : null;
                } catch (e) {
                }
                s.base = v;
                ctx.save();
                root.querySelectorAll('[data-g=b] button').forEach(q => q.setAttribute('aria-pressed', q.dataset.v === v));
                paintChips();
                paintH();
                if (cur !== null) {
                    inp.value = BASES[v] === 10 ? String(cur) : (cur >>> 0).toString(BASES[v]).toUpperCase();
                    go();
                }
            });
            paintChips();
            paintH();
            if (inp.value) go();
        }
    };

    window.APPS = [
        {id: 'calc', name: 'Calculate', glyph: '1+2', color: '#2747d9'},
        statApp, tableApp, eqApp, ineqApp, distApp, cxApp, laApp('m'), laApp('v'), sheetApp, ratioApp, mathboxApp, basenApp
    ];
})();