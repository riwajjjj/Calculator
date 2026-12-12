/* Shell, Calculate app, sheets (Format, Catalog, Variables, CALC, Settings, Home). */
{
    const C = Calc, S = C.S, $ = s => document.querySelector(s);
    const KEY = 'cw-state-v2';
    const st = {hist: [], app: 'calc', fmt: 'std', apps: {}};
    const isNum = v => typeof v === 'number' && Number.isFinite(v);
    try {
        const o = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (o && typeof o === 'object') {
            const s = o.S || {};
            if (['deg', 'rad', 'gra'].includes(s.ang)) S.ang = s.ang;
            if (s.numFmt && ['norm', 'fix', 'sci'].includes(s.numFmt.t) && Number.isInteger(s.numFmt.n)) S.numFmt = {
                t: s.numFmt.t,
                n: s.numFmt.n
            };
            if (['imp', 'mix'].includes(s.fracType)) S.fracType = s.fracType;
            if (['rect', 'polar'].includes(s.cplx)) S.cplx = s.cplx;
            if (s.vars) for (const k in S.vars) if (isNum(s.vars[k])) S.vars[k] = s.vars[k];
            if (isNum(s.ans)) S.ans = s.ans;
            if (s.cans && isNum(s.cans.re) && isNum(s.cans.im)) S.cans = s.cans;
            const okM = m => Array.isArray(m) && m.length && m.every(r => Array.isArray(r) && r.length === m[0].length && r.every(isNum));
            if (s.mats) for (const k in s.mats) if (okM(s.mats[k])) S.mats[k] = s.mats[k];
            if (s.vcts) for (const k in s.vcts) if (Array.isArray(s.vcts[k]) && s.vcts[k].every(isNum)) S.vcts[k] = s.vcts[k];
            if (Array.isArray(o.hist)) st.hist = o.hist.filter(h => h && typeof h.x === 'string' && (isNum(h.v) || Array.isArray(h.p))).slice(0, 100);
            if (typeof o.app === 'string') st.app = o.app;
            if (typeof o.fmt === 'string') st.fmt = o.fmt;
            if (o.apps && typeof o.apps === 'object') st.apps = o.apps;
        }
    } catch (e) {
    }
    let saveT;
    const save = () => {
        clearTimeout(saveT);
        saveT = setTimeout(() => {
            try {
                localStorage.setItem(KEY, JSON.stringify({
                    S: {
                        ang: S.ang,
                        numFmt: S.numFmt,
                        fracType: S.fracType,
                        cplx: S.cplx,
                        vars: S.vars,
                        ans: S.ans,
                        cans: S.cans,
                        mats: S.mats,
                        vcts: S.vcts
                    }, hist: st.hist, app: st.app, fmt: st.fmt, apps: st.apps
                }));
            } catch (e) {
            }
        }, 120);
    };

    /* ---------- keypad ---------- */
    const L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m15 6-6 6 6 6"/></svg>';
    const Rr = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m9 6 6 6-6 6"/></svg>';
    const K = [
        ['2nd', '@2nd', 0, 0, 'fn sm'], ['DEG', '@deg', 0, 0, 'fn sm'], [L, '@left', 0, 0, 'fn sm'], [Rr, '@right', 0, 0, 'fn sm'], ['x', 'x', 'y', 'y', 'fn sm'],
        ['sin', 'sin(', 'sin<sup>−1</sup>', 'asin(', 'fn'], ['cos', 'cos(', 'cos<sup>−1</sup>', 'acos(', 'fn'], ['tan', 'tan(', 'tan<sup>−1</sup>', 'atan(', 'fn'], ['ln', 'ln(', 'e<sup>x</sup>', 'e^(', 'fn'], ['log', 'log(', '10<sup>x</sup>', '10^(', 'fn'],
        ['x<sup>2</sup>', '^2', 'x<sup>3</sup>', '^3', 'fn'], ['x<sup>y</sup>', '^', '<sup>x</sup>√▫', 'ˣ√(', 'fn'], ['√', '√(', '∛', '∛(', 'fn'], ['x<sup>−1</sup>', '^(-1)', '|x|', 'abs(', 'fn'], ['n!', '!', 'nCr', 'nCr(', 'fn'],
        ['(', '(', ',', ',', 'fn'], [')', ')', '∫', '∫(', 'fn'], ['π', 'π', 'nPr', 'nPr(', 'fn'], ['e', 'e', 'Ran#', 'Ran#', 'fn'], ['%', '%', '°', '°', 'fn'],
        ['7', '7'], ['8', '8'], ['9', '9'], ['⌫', '@back', 0, 0, 'fn'], ['AC', '@ac', 0, 0, 'clr'],
        ['4', '4'], ['5', '5'], ['6', '6'], ['×', '*', 0, 0, 'op'], ['÷', '/', 0, 0, 'op'],
        ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', 0, 0, 'op'], ['−', '-', 0, 0, 'op'],
        ['0', '0'], ['.', '.'], ['×10<sup>x</sup>', 'ᴇ', 0, 0, 'fn'], ['Ans', 'Ans', 0, 0, 'fn'], ['=', '@eq', 0, 0, 'eq']
    ];
    const NAMES = {
        '@back': 'Delete',
        '@ac': 'Clear all',
        '@eq': 'Equals',
        '@left': 'Move cursor left',
        '@right': 'Move cursor right',
        '*': 'Multiply',
        '/': 'Divide',
        '-': 'Minus',
        '+': 'Plus',
        'ᴇ': 'Times ten to the power'
    };
    const keys = $('#keys');
    keys.innerHTML = K.map((k, i) => `<button type="button" class="k ${k[4] || 'num'}" data-i="${i}">${k[2] ? `<span class="s2">${k[2]}</span>` : ''}<span class="m">${k[0]}</span></button>`).join('');
    const btns = [...keys.children];
    btns.forEach((b, i) => {
        const n = NAMES[K[i][1]];
        if (n) b.setAttribute('aria-label', n);
    });

    /* ---------- expression editing ---------- */
    const FN_ATOMS = (['ˣ√', 'asinh', 'acosh', 'atanh', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'ln', 'log', 'abs', 'nCr', 'nPr', 'GCD', 'LCM', 'Intg', 'Int', 'RanInt', 'Rnd', 'Pol', 'Rec', 'DMS', 'd/dx', '√', '∛', '∫', 'Σ', 'Π', 'Re', 'Im', 'arg', 'Conj'].map(f => f + '('));
    const ATOMS = FN_ATOMS.concat(['Ans', 'Ran#']).sort((a, b) => b.length - a.length);
    const atomEnd = s => ATOMS.find(a => s.endsWith(a)) || s.slice(-1);
    const atomStart = s => ATOMS.find(a => s.startsWith(a)) || s.slice(0, 1);
    const openCount = s => (s.match(/\(/g) || []).length - (s.match(/\)/g) || []).length;
    let expr = '', cur = 0, done = false, second = false, lastVal = null, current = null;
    const ex = $('#ex'), rs = $('#rs');
    ex.style.position = 'relative';
    const FMT_NAMES = {
        std: 'Standard',
        dec: 'Decimal',
        imp: 'Improper fraction',
        mix: 'Mixed fraction',
        rec: 'Recurring decimal',
        sci: 'Standard form (×10ⁿ)',
        eng: 'Engineering',
        dms: 'Degrees, minutes, seconds',
        fact: 'Prime factors'
    };
    const FMT_TAG = {
        std: '',
        dec: 'DEC',
        imp: 'a/b',
        mix: 'ab/c',
        rec: 'REC',
        sci: '×10ⁿ',
        eng: 'ENG',
        dms: '°′″',
        fact: 'FACT'
    };
    const heavy = s => /[∫ΣΠ]|d\/dx|Ran/.test(s);

    function paintKeys() {
        btns.forEach((b, i) => {
            const k = K[i];
            if (k[1] === '@deg') {
                b.querySelector('.m').textContent = S.ang.toUpperCase();
                b.setAttribute('aria-label', 'Angle unit ' + S.ang + ', tap to change');
                return;
            }
            if (k[1] === '@2nd') {
                b.classList.toggle('on', second);
                b.setAttribute('aria-pressed', second);
                return;
            }
            if (k[2]) {
                b.querySelector('.m').innerHTML = second ? k[2] : k[0];
                b.querySelector('.s2').innerHTML = second ? k[0] : k[2];
                b.classList.toggle('alt', second);
            }
        });
        $('#iAng').textContent = S.ang.toUpperCase();
        $('#i2').classList.toggle('on', second);
        const nf = S.numFmt.t === 'norm' ? '' : (S.numFmt.t.toUpperCase() + ' ' + S.numFmt.n);
        $('#iFmt').textContent = [nf, FMT_TAG[st.fmt]].filter(Boolean).join('  ');
        $('#iFmt').className = st.fmt !== 'std' || nf ? 'on' : '';
        $('#sd').classList.toggle('on', st.fmt !== 'std');
        $('#tFmt').innerHTML = 'Format' + (st.fmt !== 'std' ? ': <b>' + FMT_TAG[st.fmt] + '</b>' : '');
    }

    function render(err) {
        const n = Math.max(0, openCount(expr));
        if (done) ex.innerHTML = C.pretty(expr) + ' =';
        else ex.innerHTML = C.pretty(expr.slice(0, cur)) + '<span class="caret"></span>' + C.pretty(expr.slice(cur)) + (n ? '<span class="gh">' + ')'.repeat(n) + '</span>' : '');
        const c = ex.querySelector('.caret');
        if (!c || cur === expr.length) ex.scrollLeft = ex.scrollWidth;
        else {
            const x = c.offsetLeft;
            if (x < ex.scrollLeft + 20) ex.scrollLeft = x - 30; else if (x > ex.scrollLeft + ex.clientWidth - 20) ex.scrollLeft = x - ex.clientWidth + 30;
        }
        rs.className = '';
        if (err) {
            rs.className = 'err';
            rs.textContent = err;
            rs.classList.remove('shake');
            void rs.offsetWidth;
            rs.classList.add('shake');
            current = null;
            return;
        }
        let html = '';
        if (done) {
            current = lastVal;
            html = C.fmt(lastVal, st.fmt);
        } else if (!expr) {
            current = null;
            html = '0';
            rs.classList.add('pv');
        } else {
            rs.classList.add('pv');
            if (!heavy(expr)) {
                try {
                    current = C.evaluate(expr);
                    html = C.fmt(current, st.fmt);
                } catch (e) {
                    current = null;
                }
            } else current = null;
        }
        rs.innerHTML = '<span>' + html + '</span>';
        const len = rs.textContent.length;
        if (!rs.classList.contains('pv')) rs.classList.add(len > 18 ? 'lg' : len > 13 ? 'md' : 'x0');
        rs.scrollLeft = rs.scrollWidth;
    }

    function insert(t) {
        if (done) {
            done = false;
            if (/^([+\-*/^!%,°]|ᴇ|ˣ√)/.test(t) && typeof lastVal === 'number') {
                expr = 'Ans';
                cur = 3;
            } else {
                expr = '';
                cur = 0;
            }
        }
        const left = expr.slice(0, cur), right = expr.slice(cur);
        if (t === '.') {
            const m = /[\d.]*$/.exec(left)[0];
            if (m.includes('.')) return;
            if (!m) t = '0.';
        }
        if (/^[+*/^]$/.test(t) && !right && /[+\-*/^]$/.test(left)) {
            expr = left.slice(0, -1) + t;
            cur = expr.length;
            render();
            return;
        }
        if (expr.length > 300) return;
        expr = left + t + right;
        cur += t.length;
        render();
    }

    function back() {
        if (done) {
            done = false;
            cur = expr.length;
        }
        if (!cur) return;
        const a = atomEnd(expr.slice(0, cur));
        expr = expr.slice(0, cur - a.length) + expr.slice(cur);
        cur -= a.length;
        render();
    }

    function move(d) {
        if (done) {
            done = false;
            cur = d < 0 ? expr.length : 0;
            render();
            return;
        }
        if (d < 0 && cur > 0) cur -= atomEnd(expr.slice(0, cur)).length;
        else if (d > 0 && cur < expr.length) cur += atomStart(expr.slice(cur)).length;
        else if (d === -2) cur = 0; else if (d === 2) cur = expr.length;
        render();
    }

    function equals() {
        if (!expr.trim() || done) return;
        try {
            const v = C.evaluate(expr);
            if (typeof v === 'number') S.ans = v;
            lastVal = v;
            done = true;
            expr += ')'.repeat(Math.max(0, openCount(expr)));
            cur = expr.length;
            const h = typeof v === 'number' ? {x: expr, v} : {x: expr, p: v.pair};
            if (!st.hist.length || st.hist[0].x !== expr) st.hist.unshift(h);
            st.hist = st.hist.slice(0, 100);
            save();
            render();
            paintHist();
        } catch (e) {
            render(e.calc ? e.message : 'Check the expression');
        }
    }

    function cmd(c) {
        switch (c) {
            case '@2nd':
                second = !second;
                break;
            case '@deg':
                S.ang = {deg: 'rad', rad: 'gra', gra: 'deg'}[S.ang];
                save();
                render();
                break;
            case '@ac':
                expr = '';
                cur = 0;
                done = false;
                render();
                break;
            case '@back':
                back();
                break;
            case '@left':
                move(-1);
                break;
            case '@right':
                move(1);
                break;
            case '@eq':
                equals();
                break;
        }
    }

    function press(i) {
        const k = K[i], alt = second && k[3], a = alt ? k[3] : k[1];
        if (a !== '@2nd') second = false;
        a[0] === '@' && a.length > 1 ? cmd(a) : insert(a);
        paintKeys();
    }

    keys.addEventListener('click', e => {
        const b = e.target.closest('.k');
        if (b) press(+b.dataset.i);
    });

    function flash(a) {
        const i = K.findIndex(k => k[1] === a);
        const b = btns[i];
        if (!b) return;
        b.classList.add('down');
        setTimeout(() => b.classList.remove('down'), 110);
    }

    const KB = {
        Enter: '@eq',
        '=': '@eq',
        Backspace: '@back',
        Delete: '@ac',
        ArrowLeft: '@left',
        ArrowRight: '@right',
        s: 'sin(',
        c: 'cos(',
        t: 'tan(',
        l: 'ln(',
        g: 'log(',
        r: '√(',
        p: 'π',
        e: 'e',
        a: 'Ans',
        E: 'ᴇ',
        x: 'x',
        y: 'y',
        z: 'z'
    };
    document.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') {
            if (sheet.classList.contains('open')) {
                closeSheet();
                return;
            }
            if (hp.classList.contains('open')) {
                hp.classList.remove('open');
                return;
            }
        }
        if (st.app !== 'calc' || sheet.classList.contains('open')) return;
        const t = e.target;
        if (t.closest && (t.closest('input,select,textarea') || t.closest('#hist'))) return;
        if (e.key === 'f') {
            e.preventDefault();
            toggleSD();
            return;
        }
        if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault();
            move(e.key === 'Home' ? -2 : 2);
            return;
        }
        let a = e.key === 'Escape' ? '@ac' : KB[e.key];
        if (!a && /^[\d.+\-*/^()!%,]$/.test(e.key)) a = e.key;
        if (!a) return;
        e.preventDefault();
        if (a !== '@2nd') second = false;
        flash(a);
        a[0] === '@' ? cmd(a) : insert(a);
        paintKeys();
    });
// click in the expression to place the cursor at the end / start
    ex.addEventListener('click', e => {
        if (!expr) return;
        const r = ex.getBoundingClientRect();
        move(e.clientX - r.left < r.width / 2 && ex.scrollWidth <= ex.clientWidth ? -2 : 2);
    });

    /* ---------- history ---------- */
    const hl = $('#hl'), hp = $('#hist');

    function histHtml(h) {
        return h.p ? C.fmt({pair: h.p}, st.fmt) : C.fmt(h.v, st.fmt);
    }

    function paintHist() {
        hl.innerHTML = st.hist.length
            ? st.hist.map((h, i) => `<li><button type="button" data-h="${i}"><span class="q">${C.pretty(h.x)}</span><span class="a">${histHtml(h)}</span></button></li>`).join('')
            : '<li class="empty">Finished calculations show up here. Tap one to edit it again.</li>';
    }

    hl.addEventListener('click', e => {
        const b = e.target.closest('[data-h]');
        if (!b) return;
        expr = st.hist[+b.dataset.h].x;
        cur = expr.length;
        done = false;
        render();
        hp.classList.remove('open');
    });
    $('#hc').addEventListener('click', () => {
        st.hist = [];
        save();
        paintHist();
    });
    $('#hb').addEventListener('click', () => {
        paintHist();
        hp.classList.add('open');
        $('#hx').focus();
    });
    $('#hx').addEventListener('click', () => {
        hp.classList.remove('open');
        $('#hb').focus();
    });

    const copyT = $('#copyT');
    $('#copy').addEventListener('click', async () => {
        const v = done ? lastVal : current;
        if (v === null || v === undefined) return;
        try {
            await navigator.clipboard.writeText(C.toText(C.fmt(v, st.fmt)));
            copyT.textContent = 'Copied';
        } catch (e) {
            copyT.textContent = 'Copy failed';
        }
        setTimeout(() => (copyT.textContent = 'Copy'), 1400);
    });

    function toggleSD() {
        st.fmt = st.fmt === 'std' ? 'dec' : 'std';
        save();
        paintKeys();
        render();
        paintHist();
    }

    $('#sd').addEventListener('click', toggleSD);

    /* ---------- sheets ---------- */
    const sheet = $('#sheet'), shT = $('#shT'), shB = $('#shB');
    let sheetKind = null, sheetReturn = null;

    function openSheet(kind, title, html, bind) {
        sheetKind = kind;
        sheetReturn = document.activeElement;
        shT.textContent = title;
        shB.innerHTML = html;
        shB.scrollTop = 0;
        sheet.classList.add('open');
        if (bind) bind(shB);
        const f = shB.querySelector('[data-autofocus]') || $('#shX');
        f.focus();
    }

    function closeSheet() {
        sheet.classList.remove('open');
        sheetKind = null;
        if (sheetReturn && sheetReturn.focus) sheetReturn.focus();
    }

    $('#shX').addEventListener('click', closeSheet);
    const esc = C.esc;

// Format
    function openFormat() {
        const v = done ? lastVal : current;
        const ex = k => (typeof v === 'number' ? C.fmt(v, k) : '');
        openSheet('fmt', 'Format', '<p class="note" style="margin:0 0 10px;color:var(--soft);font-size:14px">How the result is shown. The value itself doesn’t change.</p><div class="opt">' +
            Object.keys(FMT_NAMES).map(k => `<button type="button" data-f="${k}" aria-pressed="${st.fmt === k}"><span>${FMT_NAMES[k]}</span><small>${ex(k)}</small></button>`).join('') + '</div>',
            b => b.addEventListener('click', e => {
                const t = e.target.closest('[data-f]');
                if (!t) return;
                st.fmt = t.dataset.f;
                save();
                paintKeys();
                render();
                paintHist();
                closeSheet();
            }));
    }

    $('#tFmt').addEventListener('click', openFormat);

// Catalog
    const U = {
        Length: {
            m: 1,
            km: 1e3,
            cm: 1e-2,
            mm: 1e-3,
            'μm': 1e-6,
            nm: 1e-9,
            in: 0.0254,
            ft: 0.3048,
            yd: 0.9144,
            mile: 1609.344,
            'n mile': 1852,
            ly: 9.4607304725808e15,
            pc: 3.0856775814913673e16
        },
        Area: {
            'm²': 1,
            'km²': 1e6,
            'cm²': 1e-4,
            ha: 1e4,
            acre: 4046.8564224,
            'ft²': 0.09290304,
            'in²': 6.4516e-4,
            'mile²': 2589988.110336
        },
        Volume: {
            'm³': 1,
            L: 1e-3,
            mL: 1e-6,
            'cm³': 1e-6,
            'gal (US)': 3.785411784e-3,
            'gal (UK)': 4.54609e-3,
            'ft³': 0.028316846592,
            'in³': 1.6387064e-5,
            'pt (US)': 4.73176473e-4,
            'fl oz (US)': 2.95735295625e-5
        },
        Mass: {
            kg: 1,
            g: 1e-3,
            mg: 1e-6,
            t: 1e3,
            lb: 0.45359237,
            oz: 0.028349523125,
            stone: 6.35029318,
            'u (atomic)': 1.6605390666e-27
        },
        Speed: {'m/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 1852 / 3600, 'ft/s': 0.3048},
        Pressure: {
            Pa: 1,
            kPa: 1e3,
            bar: 1e5,
            atm: 101325,
            mmHg: 133.322387415,
            psi: 6894.757293168,
            'kgf/cm²': 98066.5
        },
        Energy: {
            J: 1,
            kJ: 1e3,
            cal: 4.184,
            kcal: 4184,
            kWh: 3.6e6,
            eV: 1.602176634e-19,
            BTU: 1055.05585262,
            'kgf·m': 9.80665
        },
        Power: {W: 1, kW: 1e3, hp: 745.69987158227, PS: 735.49875, 'kgf·m/s': 9.80665, 'cal/s': 4.184},
        Time: {s: 1, min: 60, h: 3600, day: 86400, week: 604800, 'year (365 d)': 31536000},
        Temperature: {'°C': 'C', '°F': 'F', K: 'K'}
    };
    const toK = (v, u) => (u === 'C' ? v + 273.15 : u === 'F' ? (v - 32) * 5 / 9 + 273.15 : v);
    const fromK = (v, u) => (u === 'C' ? v - 273.15 : u === 'F' ? (v - 273.15) * 9 / 5 + 32 : v);
    const CONSTS = [
        ['Proton mass', 'mₚ', 1.67262192369e-27, 'kg'], ['Neutron mass', 'mₙ', 1.67492749804e-27, 'kg'], ['Electron mass', 'mₑ', 9.1093837015e-31, 'kg'], ['Muon mass', 'm_μ', 1.883531627e-28, 'kg'],
        ['Bohr radius', 'a₀', 5.29177210903e-11, 'm'], ['Planck constant', 'h', 6.62607015e-34, 'J s'], ['Reduced Planck constant', 'ħ', 1.054571817e-34, 'J s'], ['Nuclear magneton', 'μN', 5.0507837461e-27, 'J/T'],
        ['Bohr magneton', 'μB', 9.2740100783e-24, 'J/T'], ['Classical electron radius', 'rₑ', 2.8179403262e-15, 'm'], ['Compton wavelength', 'λc', 2.42631023867e-12, 'm'], ['Rydberg constant', 'R∞', 10973731.56816, '1/m'],
        ['Atomic mass constant', 'u', 1.6605390666e-27, 'kg'], ['Proton magnetic moment', 'μₚ', 1.41060679736e-26, 'J/T'], ['Electron magnetic moment', 'μₑ', -9.2847647043e-24, 'J/T'], ['Faraday constant', 'F', 96485.33212, 'C/mol'],
        ['Elementary charge', 'e', 1.602176634e-19, 'C'], ['Avogadro constant', 'Nₐ', 6.02214076e23, '1/mol'], ['Boltzmann constant', 'k', 1.380649e-23, 'J/K'], ['Molar volume of ideal gas (273.15 K, 100 kPa)', 'Vm', 0.02271095464, 'm³/mol'],
        ['Molar gas constant', 'R', 8.314462618, 'J/(mol K)'], ['Speed of light in vacuum', 'c₀', 299792458, 'm/s'], ['First radiation constant', 'c₁', 3.741771852e-16, 'W m²'], ['Second radiation constant', 'c₂', 0.01438776877, 'm K'],
        ['Stefan–Boltzmann constant', 'σ', 5.670374419e-8, 'W/(m² K⁴)'], ['Electric constant', 'ε₀', 8.8541878128e-12, 'F/m'], ['Magnetic constant', 'μ₀', 1.25663706212e-6, 'N/A²'], ['Magnetic flux quantum', 'Φ₀', 2.067833848e-15, 'Wb'],
        ['Standard gravity', 'g', 9.80665, 'm/s²'], ['Conductance quantum', 'G₀', 7.748091729e-5, 'S'], ['Impedance of vacuum', 'Z₀', 376.730313668, 'Ω'], ['Celsius zero', 't', 273.15, 'K'],
        ['Gravitational constant', 'G', 6.6743e-11, 'm³/(kg s²)'], ['Standard atmosphere', 'atm', 101325, 'Pa'], ['Fine-structure constant', 'α', 7.2973525693e-3, ''], ['Josephson constant', 'Kⱼ', 4.835978484e14, 'Hz/V'], ['von Klitzing constant', 'Rₖ', 25812.80745, 'Ω']
    ];
    const CAT = [
        ['Calculus', [['∫(', '∫(f(x),a,b)', 'Definite integral of f(x) from a to b'], ['d/dx(', 'd/dx(f(x),a)', 'Derivative of f(x) at x = a'], ['Σ(', 'Σ(f(x),a,b)', 'Sum of f(x) for x = a to b'], ['Π(', 'Π(f(x),a,b)', 'Product of f(x) for x = a to b']]],
        ['Numbers', [['abs(', 'abs(x)', 'Absolute value'], ['Int(', 'Int(x)', 'Integer part (towards zero)'], ['Intg(', 'Intg(x)', 'Largest integer ≤ x'], ['Rnd(', 'Rnd(x)', 'Round to the display format'], ['GCD(', 'GCD(a,b,…)', 'Greatest common divisor (HCF)'], ['LCM(', 'LCM(a,b,…)', 'Least common multiple'], ['%', '%', 'Percent (÷ 100)']]],
        ['Probability', [['!', 'x!', 'Factorial'], ['nCr(', 'nCr(n,r)', 'Combinations'], ['nPr(', 'nPr(n,r)', 'Permutations'], ['Ran#', 'Ran#', 'Random number from 0 to 0.999'], ['RanInt(', 'RanInt(a,b)', 'Random whole number from a to b']]],
        ['Powers & logs', [['log(', 'log(a,b)', 'Logarithm of b to base a'], ['log(', 'log(x)', 'Common logarithm (base 10)'], ['ln(', 'ln(x)', 'Natural logarithm'], ['e^(', 'eˣ', 'Exponential'], ['10^(', '10ˣ', 'Power of ten'], ['√(', '√(x)', 'Square root'], ['∛(', '∛(x)', 'Cube root'], ['ˣ√(', 'ⁿ√x', 'n-th root: type n first, like 4ˣ√(8) for the 4th root of 8'], ['^2', 'x²', 'Square'], ['^3', 'x³', 'Cube'], ['^(-1)', 'x⁻¹', 'Reciprocal']]],
        ['Angles & trig', [['sin(', 'sin'], ['cos(', 'cos'], ['tan(', 'tan'], ['asin(', 'sin⁻¹'], ['acos(', 'cos⁻¹'], ['atan(', 'tan⁻¹'], ['sinh(', 'sinh', 'Hyperbolic sine'], ['cosh(', 'cosh', 'Hyperbolic cosine'], ['tanh(', 'tanh', 'Hyperbolic tangent'], ['asinh(', 'sinh⁻¹'], ['acosh(', 'cosh⁻¹'], ['atanh(', 'tanh⁻¹'], ['°', 'x°', 'Value is in degrees'], ['ʳ', 'xʳ', 'Value is in radians'], ['ᵍ', 'xᵍ', 'Value is in gradians'], ['DMS(', 'DMS(d,m,s)', 'Degrees, minutes, seconds to decimal'], ['Pol(', 'Pol(x,y)', 'Rectangular to polar: r and θ'], ['Rec(', 'Rec(r,θ)', 'Polar to rectangular: x and y']]],
        ['Variables', 'ABCDEFMxyz'.split('').map(v => [v, v, 'Variable ' + v + ' = ' + C.toText(C.fmt(S.vars[v], 'dec'))]).concat([['Ans', 'Ans', 'Last answer']])],
        ['Constants', CONSTS.map(c => ['(' + C.plain(c[2]) + ')', c[1], c[0] + ' · ' + C.toText(C.fmt(c[2], 'dec')) + ' ' + c[3]])],
        ['Unit conversion', null]
    ];
    let catTab = 0;

    function catItems(items) {
        return '<ul class="cl">' + items.map(it => `<li><button type="button" data-ins="${esc(it[0])}"><span class="s">${esc(it[1])}</span><span class="d">${esc(it[2] || '')}</span></button></li>`).join('') + '</ul>';
    }

    function convHtml() {
        const cats = Object.keys(U);
        return `<div class="ap" id="conv"><div class="fl"><label class="f">Quantity<select class="in" id="cvC">${cats.map(c => `<option>${c}</option>`).join('')}</select></label>
  <label class="f">Value<input class="in" id="cvV" value="1" inputmode="decimal"></label></div>
  <div class="fl"><label class="f">From<select class="in" id="cvF"></select></label><label class="f">To<select class="in" id="cvT"></select></label></div>
  <div class="scr"><span class="big" id="cvR"></span></div><div class="row"><button class="btn" type="button" id="cvI">Insert result</button></div></div>`;
    }

    function bindConv(b) {
        const c = b.querySelector('#cvC'), f = b.querySelector('#cvF'), t = b.querySelector('#cvT'),
            v = b.querySelector('#cvV'), r = b.querySelector('#cvR');
        let res = null;
        const fill = () => {
            const us = Object.keys(U[c.value]);
            f.innerHTML = us.map(u => `<option>${esc(u)}</option>`).join('');
            t.innerHTML = f.innerHTML;
            t.selectedIndex = Math.min(1, us.length - 1);
            calc();
        };
        const calc = () => {
            try {
                const x = C.evaluate(v.value || '0'), tbl = U[c.value], a = tbl[f.value], z = tbl[t.value];
                res = typeof a === 'string' ? fromK(toK(x, a), z) : x * a / z;
                r.innerHTML = C.fmt(res, 'dec') + ' ' + esc(t.value);
                v.classList.remove('bad');
            } catch (e) {
                res = null;
                r.textContent = '';
                v.classList.add('bad');
            }
        };
        c.addEventListener('change', fill);
        f.addEventListener('change', calc);
        t.addEventListener('change', calc);
        v.addEventListener('input', calc);
        b.querySelector('#cvI').addEventListener('click', () => {
            if (res === null) return;
            insertFromSheet(res < 0 ? '(' + C.plain(res) + ')' : C.plain(res));
        });
        fill();
    }

    function insertFromSheet(t) {
        closeSheet();
        if (st.app !== 'calc') return;
        insert(t);
        paintKeys();
    }

    function openCatalog() {
        const body = () => {
            const tabs = '<div class="tabs" role="tablist">' + CAT.map((c, i) => `<button type="button" role="tab" data-t="${i}" aria-selected="${i === catTab}">${c[0]}</button>`).join('') + '</div>';
            return '<input class="in" id="cs" placeholder="Search functions and constants" style="margin-bottom:8px" data-autofocus>' + tabs + '<div id="cbody" style="margin-top:10px">' + (CAT[catTab][1] ? catItems(CAT[catTab][1]) : convHtml()) + '</div>';
        };
        CAT[5][1] = 'ABCDEFMxyz'.split('').map(v => [v, v, 'Variable ' + v + ' = ' + C.toText(C.fmt(S.vars[v], 'dec'))]).concat([['Ans', 'Ans', 'Last answer']]);
        openSheet('cat', 'Catalog', body(), b => {
            if (!CAT[catTab][1]) bindConv(b);
            b.addEventListener('click', e => {
                const t = e.target.closest('[data-t]');
                if (t) {
                    catTab = +t.dataset.t;
                    const s = b.querySelector('#cs').value;
                    b.innerHTML = body();
                    b.querySelector('#cs').value = s;
                    if (!CAT[catTab][1]) bindConv(b);
                    b.querySelector('[data-t="' + catTab + '"]').focus();
                    return;
                }
                const i = e.target.closest('[data-ins]');
                if (i) insertFromSheet(i.dataset.ins);
            });
            b.addEventListener('input', e => {
                if (e.target.id !== 'cs') return;
                const q = e.target.value.trim().toLowerCase(), cb = b.querySelector('#cbody');
                if (!q) {
                    cb.innerHTML = CAT[catTab][1] ? catItems(CAT[catTab][1]) : convHtml();
                    if (!CAT[catTab][1]) bindConv(b);
                    return;
                }
                const all = CAT.filter(c => c[1]).flatMap(c => c[1]).filter(it => (it[1] + ' ' + (it[2] || '')).toLowerCase().includes(q));
                cb.innerHTML = all.length ? catItems(all) : '<p class="empty">Nothing matches “' + esc(e.target.value) + '”.</p>';
            });
        });
    }

    $('#tCat').addEventListener('click', openCatalog);

// Variables
    function openVars() {
        const rows = () => 'ABCDEFMxyz'.split('').map(v => `<div class="vr"><b>${v}</b><input class="in" data-v="${v}" value="${esc(C.toText(C.fmt(S.vars[v], 'dec')))}" aria-label="Value of ${v}"><button class="btn2" type="button" data-iv="${v}">Insert</button><button class="btn2" type="button" data-sv="${v}">Ans→${v}</button></div>`).join('');
        openSheet('var', 'Variables', `<p class="note" style="margin:0 0 10px;color:var(--soft);font-size:14px">Type a value or an expression, or store the last answer (${C.fmt(S.ans, 'dec')}).</p><div id="vrs">${rows()}</div>
    <div class="sec">Memory M</div><div class="row"><button class="btn2" type="button" id="mP">M+ (add result)</button><button class="btn2" type="button" id="mM">M− (subtract result)</button><button class="btn2" type="button" id="vClr">Clear all variables</button></div>`, b => {
            const refresh = () => {
                b.querySelector('#vrs').innerHTML = rows();
            };
            b.addEventListener('change', e => {
                const i = e.target.closest('[data-v]');
                if (!i) return;
                try {
                    S.vars[i.dataset.v] = C.evaluate(i.value || '0');
                    i.classList.remove('bad');
                    save();
                    render();
                } catch (er) {
                    i.classList.add('bad');
                }
            });
            b.addEventListener('click', e => {
                const t = e.target;
                if (t.dataset.iv) insertFromSheet(t.dataset.iv);
                else if (t.dataset.sv) {
                    S.vars[t.dataset.sv] = S.ans;
                    save();
                    refresh();
                    render();
                } else if (t.id === 'mP' || t.id === 'mM') {
                    const v = done ? lastVal : current;
                    if (typeof v !== 'number') return;
                    S.vars.M += t.id === 'mP' ? v : -v;
                    save();
                    refresh();
                } else if (t.id === 'vClr') {
                    for (const k in S.vars) S.vars[k] = 0;
                    save();
                    refresh();
                    render();
                }
            });
        });
    }

    $('#tVar').addEventListener('click', openVars);

// CALC
    function openCALC() {
        let vs = [];
        try {
            vs = [...new Set(C.lex(expr).filter(t => t.k === 'v').map(t => t.v))];
        } catch (e) {
        }
        if (!vs.length) {
            openSheet('calc', 'CALC', '<p class="empty">CALC fills in variables for you. Type an expression that uses A–F, M, x, y or z first, for example <b>x^2 + 2x</b>, then tap CALC.</p>');
            return;
        }
        openSheet('calc', 'CALC', `<p class="note" style="margin:0 0 10px;color:var(--soft);font-size:14px">Enter values for <span style="font-family:var(--mono)">${C.pretty(expr)}</span></p><div class="fl">${vs.map((v, i) => `<label class="f">${v}<input class="in" data-cv="${v}" value="${esc(C.toText(C.fmt(S.vars[v], 'dec')))}" ${i ? '' : 'data-autofocus'}></label>`).join('')}</div><div class="row" style="margin-top:12px"><button class="btn" type="button" id="cGo">Calculate</button></div>`, b => {
            const go = () => {
                let ok = true;
                b.querySelectorAll('[data-cv]').forEach(i => {
                    try {
                        S.vars[i.dataset.cv] = C.evaluate(i.value || '0');
                        i.classList.remove('bad');
                    } catch (e) {
                        ok = false;
                        i.classList.add('bad');
                    }
                });
                if (!ok) return;
                save();
                closeSheet();
                done = false;
                equals();
            };
            b.querySelector('#cGo').addEventListener('click', go);
            b.addEventListener('keydown', e => {
                if (e.key === 'Enter') go();
            });
        });
    }

    $('#tCalc').addEventListener('click', openCALC);

// Settings
    function openSettings() {
        const seg = (name, opts, cur) => `<div class="seg" data-g="${name}">` + opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('') + '</div>';
        const body = () => `<div class="sec">Angle unit</div>${seg('ang', [['deg', 'Degrees'], ['rad', 'Radians'], ['gra', 'Gradians']], S.ang)}
    <div class="sec">Number format</div>${seg('nf', [['norm1', 'Norm 1'], ['norm2', 'Norm 2'], ['fix', 'Fix'], ['sci', 'Sci']], S.numFmt.t === 'norm' ? 'norm' + S.numFmt.n : S.numFmt.t)}
    ${S.numFmt.t !== 'norm' ? `<label class="f" style="margin-top:8px;max-width:220px">${S.numFmt.t === 'fix' ? 'Decimal places' : 'Significant digits (0 = 10)'}<select class="in" id="nfn">${Array.from({length: 10}, (_, i) => `<option ${i === S.numFmt.n ? 'selected' : ''}>${i}</option>`).join('')}</select></label>` : ''}
    <p class="note" style="font-size:13px;color:var(--soft);margin:6px 0 0">Norm 1 switches to ×10ⁿ below 0.01, Norm 2 below 0.000000001. Fix and Sci set the digits shown.</p>
    <div class="sec">Fraction result</div>${seg('fr', [['imp', 'Improper  7/4'], ['mix', 'Mixed  1 3/4']], S.fracType)}
    <div class="sec">Complex result</div>${seg('cx', [['rect', 'a + bi'], ['polar', 'r∠θ']], S.cplx)}
    <div class="sec">Reset</div><button class="btn2" type="button" id="rst">Reset all settings, memory and data</button>`;
        openSheet('set', 'Settings', body(), b => {
            let armed = false;
            b.addEventListener('click', e => {
                const t = e.target.closest('[data-v]'), g = t && t.closest('[data-g]');
                if (g) {
                    const v = t.dataset.v;
                    if (g.dataset.g === 'ang') S.ang = v;
                    if (g.dataset.g === 'nf') S.numFmt = v.startsWith('norm') ? {t: 'norm', n: +v.slice(4)} : {
                        t: v,
                        n: v === 'fix' ? 2 : 0
                    };
                    if (g.dataset.g === 'fr') S.fracType = v;
                    if (g.dataset.g === 'cx') S.cplx = v;
                    save();
                    b.innerHTML = body();
                    paintKeys();
                    render();
                    paintHist();
                    refreshApp();
                    const nb = b.querySelector(`[data-g="${g.dataset.g}"] [data-v="${v}"]`);
                    if (nb) nb.focus();
                    return;
                }
                if (e.target.id === 'rst') {
                    if (!armed) {
                        armed = true;
                        e.target.textContent = 'Tap again to erase everything';
                        e.target.style.background = 'var(--acc)';
                        e.target.style.color = '#fff';
                        return;
                    }
                    try {
                        localStorage.removeItem(KEY);
                    } catch (er) {
                    }
                    location.reload();
                }
            });
            b.addEventListener('change', e => {
                if (e.target.id === 'nfn') {
                    S.numFmt.n = +e.target.value;
                    save();
                    paintKeys();
                    render();
                    paintHist();
                    refreshApp();
                }
            });
        });
    }

    $('#setb').addEventListener('click', openSettings);

    /* ---------- apps & home ---------- */
    const APPS = window.APPS;
    const icon = a => `<span class="ic" style="background:${a.color}">${a.glyph}</span>`;

    function openHome() {
        openSheet('home', 'Apps', '<div class="home">' + APPS.map(a => `<button type="button" class="tile" data-app="${a.id}" aria-current="${a.id === st.app}">${icon(a)}<span>${a.name}</span></button>`).join('') + '</div>', b => {
            b.addEventListener('click', e => {
                const t = e.target.closest('[data-app]');
                if (t) {
                    closeSheet();
                    setApp(t.dataset.app);
                }
            });
            const curT = b.querySelector('[aria-current=true]');
            if (curT) curT.focus();
        });
    }

    $('#appbtn').addEventListener('click', () => (sheetKind === 'home' ? closeSheet() : openHome()));
    const view = $('#appView'), wrap = $('#wrap');
    const ctx = id => ({
        state: (st.apps[id] = st.apps[id] && typeof st.apps[id] === 'object' ? st.apps[id] : {}),
        save
    });

    function setApp(id) {
        const a = APPS.find(x => x.id === id) || APPS[0];
        st.app = a.id;
        save();
        $('#appIc').outerHTML = `<span class="ic" id="appIc" style="background:${a.color}">${a.glyph}</span>`;
        $('#appName').textContent = a.name;
        wrap.classList.toggle('wide', a.id !== 'calc');
        if (a.id === 'calc') {
            view.innerHTML = '';
            render();
            return;
        }
        view.innerHTML = '';
        const host = document.createElement('div');
        host.className = 'appscr';
        view.appendChild(host);
        try {
            a.render(host, ctx(a.id));
        } catch (e) {
            view.innerHTML = '<p class="empty">This app hit a problem: ' + esc(e.message) + '</p>';
        }
    }

    function refreshApp() {
        if (st.app !== 'calc') setApp(st.app);
    }

    paintKeys();
    paintHist();
    render();
    setApp(st.app);
}