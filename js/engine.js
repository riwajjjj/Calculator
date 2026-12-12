/* Calc engine: parsing, real / complex / matrix-vector maths, and Casio-style output formats. */
(function () {
    'use strict';
    const S = {
        ang: 'deg',                     // deg | rad | gra
        numFmt: {t: 'norm', n: 2},    // norm 1|2, fix 0-9, sci 0-9
        fracType: 'imp',                // imp | mix
        cplx: 'rect',                   // rect | polar
        vars: {A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, M: 0, x: 0, y: 0, z: 0},
        ans: 0, cans: {re: 0, im: 0},
        mats: {}, vcts: {}
    };
    const E = m => Object.assign(new Error(m), {calc: true});
    const PI = Math.PI;
    const toR = x => (S.ang === 'deg' ? x * PI / 180 : S.ang === 'gra' ? x * PI / 200 : x);
    const fromR = x => (S.ang === 'deg' ? x * 180 / PI : S.ang === 'gra' ? x * 200 / PI : x);
    const clean = (x, s = 1) => (Math.abs(x) < 1e-13 * s ? 0 : x);
    const reEsc = s => s.replace(/[.*+?^${}()|[\]\\\/#]/g, '\\$&');

    /* ---------- lexer ---------- */
    const FNS = ['asinh', 'acosh', 'atanh', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sin', 'cos', 'tan', 'ln', 'log', 'abs', 'nCr', 'nPr', '√', '∛', '∫', 'd/dx', 'Σ', 'Π', 'GCD', 'LCM', 'Intg', 'Int', 'RanInt', 'Rnd', 'Pol', 'Rec', 'DMS', 'Re', 'Im', 'arg', 'Conj', 'Sum', 'Mean', 'Min', 'Max', 'det', 'Trn', 'Rref', 'Ref', 'Identity', 'DotP', 'CrossP', 'Angle', 'UnitV'];
    const CSTS = ['MatAns', 'MatA', 'MatB', 'MatC', 'MatD', 'VctAns', 'VctA', 'VctB', 'VctC', 'VctD', 'Ans', 'Ran#', 'π', 'e', 'i'];
    const byLen = a => a.slice().sort((p, q) => q.length - p.length).map(reEsc).join('|');
    const FN_RE = new RegExp('^(' + byLen(FNS) + ')'), CS_RE = new RegExp('^(' + byLen(CSTS) + ')');
    const VARS = 'ABCDEFMxyz';

    function lex(src) {
        const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-');
        const t = [];
        let i = 0, m;
        while (i < s.length) {
            const r = s.slice(i), c = s[i];
            if (c === ' ') {
                i++;
                continue;
            }
            if ((m = /^(\d+\.?\d*|\.\d+)(ᴇ[+-]?\d+)?/.exec(r))) {
                t.push({k: 'n', v: parseFloat(m[0].replace('ᴇ', 'e'))});
                i += m[0].length;
                continue;
            }
            if ((m = /^ᴇ[+-]?\d+/.exec(r))) {
                t.push({k: 'n', v: parseFloat('1' + m[0].replace('ᴇ', 'e'))});
                i += m[0].length;
                continue;
            }
            if ((m = FN_RE.exec(r))) {
                t.push({k: 'f', v: m[0]});
                i += m[0].length;
                continue;
            }
            if ((m = CS_RE.exec(r))) {
                t.push({k: 'c', v: m[0]});
                i += m[0].length;
                continue;
            }
            if (VARS.includes(c)) {
                t.push({k: 'v', v: c});
                i++;
                continue;
            }
            if (r.startsWith('ˣ√')) {
                t.push({k: 'ˣ√'});
                i += 2;
                continue;
            }
            if ('+-*/^!%(),∠°ʳᵍ'.includes(c)) {
                t.push({k: c});
                i++;
                continue;
            }
            if (c === 'ᴇ') throw E('Add digits after ×10ˣ');
            if (c === '=') throw E('“=” only works in the Equation Solver');
            throw E('Unexpected “' + c + '”');
        }
        return t;
    }

    /* ---------- parser → closures ---------- */
    function compile(src, M) {
        const tk = lex(src);
        let p = 0;
        if (!tk.length) throw E('Type an expression first');
        const peek = () => tk[p], next = () => tk[p++], is = (...k) => peek() && k.includes(peek().k);
        const starts = () => is('n', 'f', 'c', 'v', '(');
        const close = () => {
            if (!peek()) return;
            if (peek().k === ')') {
                p++;
                return;
            }
            throw E('Missing “)”');
        };
        const expr = () => {
            let a = term();
            while (is('+', '-')) {
                const o = next().k, b = term(), x = a;
                a = env => M.bin(o, x(env), b(env));
            }
            return a;
        };
        const term = () => {
            let a = unary();
            for (; ;) {
                if (is('*', '/', '∠')) {
                    const o = next().k, b = unary(), x = a;
                    a = env => M.bin(o, x(env), b(env));
                } else if (starts()) {
                    const b = power(), x = a;
                    a = env => M.bin('*', x(env), b(env));
                } else return a;
            }
        };
        const unary = () => {
            if (is('-', '+')) {
                const o = next().k, a = unary();
                return o === '-' ? env => M.neg(a(env)) : a;
            }
            return power();
        };
        const power = () => {
            const b = postfix();
            if (is('^', 'ˣ√')) {
                const o = next().k, x = unary();
                return env => M.bin(o, b(env), x(env));
            }
            return b;
        };
        const postfix = () => {
            let a = primary();
            while (is('!', '%', '°', 'ʳ', 'ᵍ')) {
                const o = next().k, x = a;
                a = env => M.post(o, x(env));
            }
            return a;
        };
        const primary = () => {
            const t = next();
            if (!t) throw E('The expression isn’t finished');
            if (t.k === 'n') {
                const v = M.num(t.v);
                return () => v;
            }
            if (t.k === 'c') return M.cst(t.v);
            if (t.k === 'v') return M.vr(t.v);
            if (t.k === '(') {
                if (is(')')) throw E('Empty brackets');
                const a = expr();
                close();
                return a;
            }
            if (t.k === 'f') {
                let args = [];
                if (is('(')) {
                    next();
                    if (!is(')')) {
                        args.push(expr());
                        while (is(',')) {
                            next();
                            args.push(expr());
                        }
                    }
                    close();
                } else {
                    if (!peek()) throw E('The expression isn’t finished');
                    args = [unary()];
                }
                return M.call(t.v, args);
            }
            if (t.k === 'ˣ√') throw E('Type the root number first, like 4 then ˣ√ then 8');
            throw E('Unexpected “' + t.k + '”');
        };
        const root = expr();
        if (p < tk.length) throw E('Unexpected “' + (tk[p].v || tk[p].k) + '”');
        return root;
    }

    /* ---------- numeric helpers ---------- */
    const LG = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

    function gamma(z) {
        if (z < 0.5) return PI / (Math.sin(PI * z) * gamma(1 - z));
        z -= 1;
        let x = LG[0];
        for (let i = 1; i < 9; i++) x += LG[i] / (z + i);
        const t = z + 7.5;
        return Math.sqrt(2 * PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
    }

    function lgamma(z) {
        if (z < 0.5) return Math.log(PI / Math.abs(Math.sin(PI * z))) - lgamma(1 - z);
        z -= 1;
        let x = LG[0];
        for (let i = 1; i < 9; i++) x += LG[i] / (z + i);
        const t = z + 7.5;
        return 0.5 * Math.log(2 * PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
    }

    function fact(n) {
        if (n < 0 && Number.isInteger(n)) throw E('Factorial of a negative whole number is undefined');
        if (n > 170) throw E('Result is too large');
        if (Number.isInteger(n)) {
            let r = 1;
            for (let i = 2; i <= n; i++) r *= i;
            return r;
        }
        return gamma(n + 1);
    }

    function nroot(n, x) {
        if (n === 0) throw E('The 0th root is undefined');
        if (x < 0) {
            if (Number.isInteger(n) && Math.abs(n) % 2 === 1) return -Math.pow(-x, 1 / n);
            throw E('No real even root of a negative number');
        }
        if (x === 0 && n < 0) throw E('Can’t divide by zero');
        const r = Math.pow(x, 1 / n), k = Math.round(r);
        return Math.abs(r - k) < 1e-12 * Math.max(1, Math.abs(r)) && Math.abs(Math.pow(k, n) - x) < 1e-9 * Math.max(1, Math.abs(x)) ? k : r;
    }

    function rpow(b, x) {
        if (b < 0 && !Number.isInteger(x)) {
            const inv = 1 / x, ri = Math.round(inv);
            if (Math.abs(inv - ri) < 1e-9 && ri % 2 !== 0) return -Math.pow(-b, x);
            throw E('No real result for a fractional power of a negative number');
        }
        if (b === 0 && x < 0) throw E('Can’t divide by zero');
        return Math.pow(b, x);
    }

    const XGK = [0.991455371120812639, 0.949107912342758525, 0.864864423359769073, 0.741531185599394440, 0.586087235467691130, 0.405845151377397167, 0.207784955007898468, 0];
    const WGK = [0.022935322010529225, 0.063092092629978553, 0.104790010322250184, 0.140653259715525919, 0.169004726639267903, 0.190350578064785410, 0.204432940075298892, 0.209482141084727828];
    const WG = [0.129484966168869693, 0.279705391489276668, 0.381830050505118945, 0.417959183673469388];

    function integrate(f, a, b) {
        if (a === b) return 0;
        if (a > b) return -integrate(f, b, a);
        let evals = 0;
        const gk = (lo, hi) => {
            const c = (lo + hi) / 2, h = (hi - lo) / 2, fc = f(c);
            let rk = fc * WGK[7], rg = fc * WG[3];
            for (let j = 0; j < 7; j++) {
                const x = h * XGK[j], s = f(c - x) + f(c + x);
                rk += WGK[j] * s;
                if (j % 2 === 1) rg += WG[(j - 1) / 2] * s;
            }
            evals += 15;
            return [rk * h, Math.abs(rk - rg) * h];
        };
        const rec = (lo, hi, tol, d) => {
            const [r, e] = gk(lo, hi);
            if (!Number.isFinite(r)) throw E('The integral doesn’t converge');
            if (e <= tol || d > 45 || evals > 300000) return r;
            const m = (lo + hi) / 2;
            return rec(lo, m, tol / 2, d + 1) + rec(m, hi, tol / 2, d + 1);
        };
        let limit = false;
        const rec2 = (lo, hi, tol, d) => {
            const [r, e] = gk(lo, hi);
            if (!Number.isFinite(r)) throw E('The integral doesn’t converge');
            if (e <= tol) return r;
            if (d > 45 || evals > 300000) {
                limit = true;
                return r;
            }
            const m = (lo + hi) / 2;
            return rec2(lo, m, tol / 2, d + 1) + rec2(m, hi, tol / 2, d + 1);
        };
        const first = gk(a, b)[0], sc = Math.max(1, Math.abs(first));
        let v;
        try {
            v = rec2(a, b, Math.max(1e-12, Math.abs(first) * 1e-12), 0);
        } catch (e) {
            limit = true;
        }
        if (limit) {
            const t = tanhSinh(f, a, b);
            if (t !== null) v = t; else if (v === undefined) throw E('The integral doesn’t converge');
        }
        return clean(v, sc);
    }

    function tanhSinh(f, a, b) {
        const h = (b - a) / 2;
        const term = t => {
            const u = PI / 2 * Math.sinh(t), ch = Math.cosh(u), w = PI / 2 * Math.cosh(t) / (ch * ch);
            if (!(w > 1e-300)) return 0;
            if (t === 0) return w * f((a + b) / 2);
            const d = h * 2 / (Math.exp(2 * Math.abs(u)) + 1);
            if (!(d > 0)) return 0;
            const v = w * (f(a + d) + f(b - d));
            return Number.isFinite(v) ? v : 0;
        };
        let hs = 1, sum = term(0);
        for (let k = 1; k <= 4; k++) sum += term(k);
        let I = hs * sum, prev;
        for (let lvl = 1; lvl < 12; lvl++) {
            hs /= 2;
            for (let t = hs; t <= 4; t += 2 * hs) sum += term(t);
            prev = I;
            I = hs * sum;
            if (Math.abs(I - prev) < 1e-12 * Math.max(1, Math.abs(I))) return h * I;
        }
        return Number.isFinite(I) ? h * I : null;
    }

    function deriv(f, x) {
        let h = 1e-2 * Math.max(1, Math.abs(x));
        const T = [];
        for (let i = 0; i < 5; i++) {
            T[i] = [(f(x + h) - f(x - h)) / (2 * h)];
            for (let j = 1; j <= i; j++) T[i][j] = T[i][j - 1] + (T[i][j - 1] - T[i - 1][j - 1]) / (Math.pow(4, j) - 1);
            h /= 2;
        }
        const v = T[4][4];
        if (!Number.isFinite(v)) throw E('The derivative doesn’t exist here');
        return clean(v, 1e3);
    }

    function gcd2(a, b) {
        a = Math.abs(a);
        b = Math.abs(b);
        while (b) [a, b] = [b, a % b];
        return a;
    }

    function needInts(f, a) {
        if (a.some(v => !Number.isInteger(v))) throw E(f + ' needs whole numbers');
    }

    function rnd(x) {
        const f = S.numFmt;
        if (f.t === 'fix') return parseFloat(x.toFixed(f.n));
        if (f.t === 'sci') return parseFloat(x.toPrecision(f.n || 10));
        return parseFloat(x.toPrecision(10));
    }

    /* ---------- real maths ---------- */
    const isN = v => typeof v === 'number';
    const need = v => {
        if (isN(v)) return v;
        throw E(v && v.pair ? 'Pol and Rec give two values, so use them on their own' : 'That needs a plain number');
    };

    function realFn(f, a) {
        const n = a.length, x = a[0];
        const one = () => {
            if (n !== 1) throw E(f + ' takes one value');
        };
        const range = (lo, hi, msg) => {
            if (x < lo || x > hi) throw E(msg);
        };
        switch (f) {
            case 'sin':
                one();
                return clean(Math.sin(toR(x)));
            case 'cos':
                one();
                return clean(Math.cos(toR(x)));
            case 'tan': {
                one();
                const r = toR(x);
                if (Math.abs(Math.cos(r)) < 1e-13) throw E('tan is undefined at this angle');
                return clean(Math.tan(r));
            }
            case 'asin':
                one();
                range(-1, 1, 'sin⁻¹ needs a value from −1 to 1');
                return fromR(Math.asin(x));
            case 'acos':
                one();
                range(-1, 1, 'cos⁻¹ needs a value from −1 to 1');
                return fromR(Math.acos(x));
            case 'atan':
                one();
                return fromR(Math.atan(x));
            case 'sinh':
            case 'cosh':
            case 'tanh':
            case 'asinh':
                one();
                return Math[f](x);
            case 'acosh':
                one();
                if (x < 1) throw E('cosh⁻¹ needs a value of 1 or more');
                return Math.acosh(x);
            case 'atanh':
                one();
                if (Math.abs(x) >= 1) throw E('tanh⁻¹ needs a value between −1 and 1');
                return Math.atanh(x);
            case 'ln':
                one();
                if (x <= 0) throw E('ln needs a positive number');
                return Math.log(x);
            case 'log':
                if (n === 1) {
                    if (x <= 0) throw E('log needs a positive number');
                    return Math.log10(x);
                }
                if (n === 2) {
                    const [b, v] = a;
                    if (b <= 0 || b === 1 || v <= 0) throw E('logₐb needs a > 0, a ≠ 1 and b > 0');
                    return Math.log(v) / Math.log(b);
                }
                throw E('log takes one or two values');
            case 'abs':
                one();
                return Math.abs(x);
            case '√':
                one();
                if (x < 0) throw E('No real square root of a negative number');
                return Math.sqrt(x);
            case '∛':
                one();
                return Math.cbrt(x);
            case 'Int':
                one();
                return Math.trunc(x);
            case 'Intg':
                one();
                return Math.floor(x);
            case 'Rnd':
                one();
                return rnd(x);
            case 'nCr':
            case 'nPr': {
                if (n !== 2) throw E(f + ' needs two values, like ' + f + '(5,2)');
                const [N, r] = a;
                if (!Number.isInteger(N) || !Number.isInteger(r) || r < 0 || N < r) throw E(f + ' needs whole numbers with n ≥ r ≥ 0');
                let v = 1;
                if (f === 'nPr') {
                    for (let i = 0; i < r; i++) v *= N - i;
                    return v;
                }
                const k = Math.min(r, N - r);
                for (let i = 1; i <= k; i++) v = v * (N - k + i) / i;
                return Math.round(v);
            }
            case 'GCD':
            case 'LCM': {
                if (n < 2) throw E(f + ' needs at least two whole numbers');
                needInts(f, a);
                if (f === 'GCD') return a.reduce(gcd2);
                return a.reduce((p, q) => (p === 0 || q === 0 ? 0 : Math.abs(p * q) / gcd2(p, q)));
            }
            case 'RanInt': {
                if (n !== 2) throw E('RanInt needs two whole numbers, like RanInt(1,6)');
                needInts(f, a);
                const [lo, hi] = a;
                if (lo > hi) throw E('RanInt needs the smaller number first');
                return lo + Math.floor(Math.random() * (hi - lo + 1));
            }
            case 'DMS': {
                if (n < 1 || n > 3) throw E('DMS takes degrees, minutes, seconds');
                const [d, m = 0, s = 0] = a;
                const sg = d < 0 ? -1 : 1;
                return sg * (Math.abs(d) + m / 60 + s / 3600);
            }
            case 'Sum':
                return a.reduce((p, q) => p + q, 0);
            case 'Mean':
                if (!n) throw E('Mean needs values');
                return a.reduce((p, q) => p + q, 0) / n;
            case 'Min':
                if (!n) throw E('Min needs values');
                return Math.min(...a);
            case 'Max':
                if (!n) throw E('Max needs values');
                return Math.max(...a);
            case 'Re':
            case 'Conj':
                one();
                return x;
            case 'Im':
                one();
                return 0;
            case 'arg':
                one();
                return x < 0 ? fromR(PI) : 0;
            default:
                throw E(f + ' works in the ' + (/^(det|Trn|Rref|Ref|Identity)$/.test(f) ? 'Matrix' : 'Vector') + ' app');
        }
    }

    function realCall(f, A) {
        const argc = k => {
            if (A.length !== k) throw E(f + ' needs ' + k + ' values');
        };
        const sub = (env, x) => Object.assign({}, env, {x});
        if (f === '∫') {
            argc(3);
            return env => integrate(x => need(A[0](sub(env, x))), need(A[1](env)), need(A[2](env)));
        }
        if (f === 'd/dx') {
            argc(2);
            return env => deriv(x => need(A[0](sub(env, x))), need(A[1](env)));
        }
        if (f === 'Σ' || f === 'Π') {
            argc(3);
            return env => {
                const a = need(A[1](env)), b = need(A[2](env));
                if (!Number.isInteger(a) || !Number.isInteger(b) || b < a) throw E(f + ' needs whole-number limits, start ≤ end');
                if (b - a > 1e5) throw E('Too many terms (100,000 at most)');
                let s = f === 'Σ' ? 0 : 1;
                for (let x = a; x <= b; x++) {
                    const v = need(A[0](sub(env, x)));
                    s = f === 'Σ' ? s + v : s * v;
                }
                return s;
            };
        }
        if (f === 'Pol') {
            argc(2);
            return env => {
                const x = need(A[0](env)), y = need(A[1](env));
                if (x === 0 && y === 0) throw E('Pol(0,0) has no angle');
                return {pair: [['r', Math.hypot(x, y)], ['θ', fromR(Math.atan2(y, x))]]};
            };
        }
        if (f === 'Rec') {
            argc(2);
            return env => {
                const r = need(A[0](env)), t = toR(need(A[1](env)));
                return {pair: [['x', clean(r * Math.cos(t), Math.abs(r))], ['y', clean(r * Math.sin(t), Math.abs(r))]]};
            };
        }
        return env => realFn(f, A.map(a => need(a(env))));
    }

    const angPost = (o, a) => (o === '°' ? fromR(a * PI / 180) : o === 'ʳ' ? fromR(a) : fromR(a * PI / 200));
    const R = {
        num: v => v,
        cst: n => {
            if (n === 'π') return () => PI;
            if (n === 'e') return () => Math.E;
            if (n === 'Ans') return () => S.ans;
            if (n === 'Ran#') return () => Math.floor(Math.random() * 1000) / 1000;
            if (n === 'i') throw E('Use the Complex app for i');
            throw E(n + ' works in the ' + (n[0] === 'M' ? 'Matrix' : 'Vector') + ' app');
        },
        vr: n => env => (env && n in env ? env[n] : S.vars[n]),
        bin: (o, a, b) => {
            need(a);
            need(b);
            switch (o) {
                case '+':
                    return a + b;
                case '-':
                    return a - b;
                case '*':
                    return a * b;
                case '/':
                    if (b === 0) throw E('Can’t divide by zero');
                    return a / b;
                case '^':
                    return rpow(a, b);
                case 'ˣ√':
                    return nroot(a, b);
                default:
                    throw E('Use the Complex app for ∠');
            }
        },
        neg: a => -need(a),
        post: (o, a) => {
            need(a);
            return o === '!' ? fact(a) : o === '%' ? a / 100 : angPost(o, a);
        },
        call: realCall
    };

    function finite(v) {
        if (isN(v)) {
            if (Number.isNaN(v)) throw E('Not a real number');
            if (!Number.isFinite(v)) throw E('Result is too large');
        }
        return v;
    }

    function evaluate(src, env) {
        return finite(compile(src, R)(env));
    }

    function fn(src) {
        const f = compile(src, R);
        return env => finite(need(f(env)));
    }

    /* ---------- complex ---------- */
    const cx = (re, im = 0) => ({re, im});
    const C = {
        add: (a, b) => cx(a.re + b.re, a.im + b.im),
        sub: (a, b) => cx(a.re - b.re, a.im - b.im),
        mul: (a, b) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re),
        div: (a, b) => {
            const d = b.re * b.re + b.im * b.im;
            if (d === 0) throw E('Can’t divide by zero');
            return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
        },
        abs: a => Math.hypot(a.re, a.im),
        arg: a => Math.atan2(a.im, a.re),
        exp: a => {
            const m = Math.exp(a.re);
            return cx(m * Math.cos(a.im), m * Math.sin(a.im));
        },
        log: a => {
            if (a.re === 0 && a.im === 0) throw E('ln(0) is undefined');
            return cx(Math.log(C.abs(a)), C.arg(a));
        },
        pow: (a, b) => {
            if (b.im === 0 && Number.isInteger(b.re) && Math.abs(b.re) <= 1024) {
                let n = Math.abs(b.re), r = cx(1), base = a;
                while (n) {
                    if (n & 1) r = C.mul(r, base);
                    base = C.mul(base, base);
                    n >>= 1;
                }
                return b.re < 0 ? C.div(cx(1), r) : r;
            }
            if (a.re === 0 && a.im === 0) return cx(0);
            return C.exp(C.mul(b, C.log(a)));
        },
        sqrt: a => {
            const r = C.abs(a), re = Math.sqrt((r + a.re) / 2), im = Math.sqrt((r - a.re) / 2);
            return cx(re, a.im < 0 ? -im : im);
        },
        tidy: a => {
            const s = Math.max(1, Math.abs(a.re), Math.abs(a.im));
            return cx(clean(a.re, s * 100), clean(a.im, s * 100));
        }
    };
    const isC = v => v && typeof v.re === 'number';
    const needC = v => {
        if (isC(v)) return v;
        throw E('That needs a number');
    };
    const realOf = (v, what) => {
        needC(v);
        if (Math.abs(v.im) > 1e-12) throw E(what + ' needs a real number');
        return v.re;
    };
    const CM = {
        num: v => cx(v),
        cst: n => {
            if (n === 'i') return () => cx(0, 1);
            if (n === 'Ans') return () => S.cans;
            if (n === 'π' || n === 'e' || n === 'Ran#') {
                const f = R.cst(n);
                return () => cx(f());
            }
            throw E(n + ' works in the ' + (n[0] === 'M' ? 'Matrix' : 'Vector') + ' app');
        },
        vr: n => env => cx(env && n in env ? env[n] : S.vars[n]),
        bin: (o, a, b) => {
            needC(a);
            needC(b);
            switch (o) {
                case '+':
                    return C.add(a, b);
                case '-':
                    return C.sub(a, b);
                case '*':
                    return C.mul(a, b);
                case '/':
                    return C.div(a, b);
                case '^':
                    return C.tidy(C.pow(a, b));
                case 'ˣ√':
                    if (b.im === 0 && a.im === 0 && (b.re >= 0 || (Number.isInteger(a.re) && Math.abs(a.re) % 2 === 1))) return cx(nroot(a.re, b.re));
                    if (a.re === 0 && a.im === 0) throw E('The 0th root is undefined');
                    return C.tidy(C.pow(b, C.div(cx(1), a)));
                case '∠': {
                    const r = realOf(a, '∠'), t = toR(realOf(b, '∠'));
                    return C.tidy(cx(r * Math.cos(t), r * Math.sin(t)));
                }
            }
        },
        neg: a => cx(-needC(a).re || 0, a.im === 0 ? 0 : -a.im),
        post: (o, a) => cx(R.post(o, realOf(a, o))),
        call: (f, A) => {
            if (['∫', 'd/dx', 'Σ', 'Π', 'Pol', 'Rec'].includes(f)) throw E(f + ' works in the Calculate app');
            return env => {
                const v = A.map(a => needC(a(env)));
                const z = v[0];
                switch (f) {
                    case 'Re':
                        return cx(z.re);
                    case 'Im':
                        return cx(z.im);
                    case 'Conj':
                        return cx(z.re, -z.im);
                    case 'abs':
                        return cx(C.abs(z));
                    case 'arg':
                        if (z.re === 0 && z.im === 0) throw E('arg(0) is undefined');
                        return cx(fromR(C.arg(z)));
                    case '√':
                        return C.tidy(C.sqrt(z));
                    case 'ln':
                        return C.tidy(C.log(z));
                    case 'log':
                        if (v.length === 1) return C.tidy(C.div(C.log(z), cx(Math.LN10)));
                        break;
                }
                if (v.some(q => Math.abs(q.im) > 1e-12)) throw E(f + ' works only on real numbers here');
                return cx(realFn(f, v.map(q => q.re)));
            };
        }
    };

    function evalComplex(src) {
        const v = compile(src, CM)();
        if (!isC(v) || !Number.isFinite(v.re) || !Number.isFinite(v.im)) throw E(Number.isNaN(v.re) ? 'Not a number' : 'Result is too large');
        return C.tidy(v);
    }

    /* ---------- matrices & vectors ---------- */
    const isMat = v => v && v.mat, isVec = v => v && v.vec;
    const dims = m => [m.length, m[0].length];
    const LA = {
        det(m) {
            const [r, c] = dims(m);
            if (r !== c) throw E('det needs a square matrix');
            const a = m.map(row => row.slice());
            let d = 1;
            for (let i = 0; i < r; i++) {
                let p = i;
                for (let k = i + 1; k < r; k++) if (Math.abs(a[k][i]) > Math.abs(a[p][i])) p = k;
                if (Math.abs(a[p][i]) < 1e-14) return 0;
                if (p !== i) {
                    [a[p], a[i]] = [a[i], a[p]];
                    d = -d;
                }
                d *= a[i][i];
                for (let k = i + 1; k < r; k++) {
                    const f = a[k][i] / a[i][i];
                    for (let j = i; j < r; j++) a[k][j] -= f * a[i][j];
                }
            }
            return clean(d, 1e3);
        },
        inv(m) {
            const [r, c] = dims(m);
            if (r !== c) throw E('Only square matrices have an inverse');
            const a = m.map((row, i) => row.concat(row.map((_, j) => (i === j ? 1 : 0))));
            for (let i = 0; i < r; i++) {
                let p = i;
                for (let k = i + 1; k < r; k++) if (Math.abs(a[k][i]) > Math.abs(a[p][i])) p = k;
                if (Math.abs(a[p][i]) < 1e-12) throw E('This matrix has no inverse (its determinant is 0)');
                [a[p], a[i]] = [a[i], a[p]];
                const d = a[i][i];
                for (let j = 0; j < 2 * r; j++) a[i][j] /= d;
                for (let k = 0; k < r; k++) if (k !== i) {
                    const f = a[k][i];
                    for (let j = 0; j < 2 * r; j++) a[k][j] -= f * a[i][j];
                }
            }
            return a.map(row => row.slice(r).map(v => clean(v, 1e3)));
        },
        mul(a, b) {
            if (a[0].length !== b.length) throw E('For A×B, A’s columns must equal B’s rows');
            return a.map(row => b[0].map((_, j) => row.reduce((s, v, k) => s + v * b[k][j], 0)));
        },
        trn: m => m[0].map((_, j) => m.map(row => row[j])),
        ech(m, reduced) {
            const a = m.map(row => row.slice()), [r, c] = dims(a);
            let lead = 0;
            for (let i = 0; i < r && lead < c; i++) {
                let p = i;
                while (Math.abs(a[p][lead]) < 1e-12) {
                    p++;
                    if (p === r) {
                        p = i;
                        lead++;
                        if (lead === c) return a.map(row => row.map(v => clean(v, 1e3)));
                    }
                }
                [a[p], a[i]] = [a[i], a[p]];
                const d = a[i][lead];
                for (let j = 0; j < c; j++) a[i][j] /= d;
                for (let k = reduced ? 0 : i + 1; k < r; k++) if (k !== i) {
                    const f = a[k][lead];
                    for (let j = 0; j < c; j++) a[k][j] -= f * a[i][j];
                }
                lead++;
            }
            return a.map(row => row.map(v => clean(v, 1e3)));
        },
        ident(n) {
            if (!Number.isInteger(n) || n < 1 || n > 4) throw E('Identity needs a size from 1 to 4');
            return Array.from({length: n}, (_, i) => Array.from({length: n}, (_, j) => (i === j ? 1 : 0)));
        }
    };
    const sameShape = (a, b) => (isMat(a) && isMat(b) ? a.mat.length === b.mat.length && a.mat[0].length === b.mat[0].length : isVec(a) && isVec(b) ? a.vec.length === b.vec.length : false);
    const mapV = (v, f) => (isMat(v) ? {mat: v.mat.map(r => r.map(f))} : isVec(v) ? {vec: v.vec.map(f)} : f(v));
    const zipV = (a, b, f) => (isMat(a) ? {mat: a.mat.map((r, i) => r.map((x, j) => f(x, b.mat[i][j])))} : {vec: a.vec.map((x, i) => f(x, b.vec[i]))});
    const needVec = (v, f) => {
        if (!isVec(v)) throw E(f + ' needs vectors');
        return v.vec;
    };
    const LM = {
        num: v => v,
        cst: n => {
            if (/^Mat/.test(n)) {
                const k = n.slice(3);
                return () => {
                    const m = S.mats[k];
                    if (!m) throw E(n + ' is empty. Fill it in first.');
                    return {mat: m};
                };
            }
            if (/^Vct/.test(n)) {
                const k = n.slice(3);
                return () => {
                    const v = S.vcts[k];
                    if (!v) throw E(n + ' is empty. Fill it in first.');
                    return {vec: v};
                };
            }
            return R.cst(n);
        },
        vr: R.vr,
        bin: (o, a, b) => {
            const A = isN(a), B = isN(b);
            if (A && B) return R.bin(o, a, b);
            switch (o) {
                case '+':
                case '-':
                    if (!sameShape(a, b)) throw E(A || B ? 'Can’t add a number to a ' + (isMat(a) || isMat(b) ? 'matrix' : 'vector') : 'The sizes don’t match');
                    return zipV(a, b, o === '+' ? (x, y) => x + y : (x, y) => x - y);
                case '*':
                    if (A) return mapV(b, v => a * v);
                    if (B) return mapV(a, v => v * b);
                    if (isMat(a) && isMat(b)) return {mat: LA.mul(a.mat, b.mat)};
                    if (isMat(a) && isVec(b)) {
                        if (a.mat[0].length !== b.vec.length) throw E('The sizes don’t match');
                        return {vec: a.mat.map(r => r.reduce((s, v, k) => s + v * b.vec[k], 0))};
                    }
                    throw E('To multiply two vectors use DotP or CrossP');
                case '/':
                    if (B) {
                        if (b === 0) throw E('Can’t divide by zero');
                        return mapV(a, v => v / b);
                    }
                    throw E('You can only divide by a number');
                case '^': {
                    if (!isMat(a) || !B || !Number.isInteger(b)) throw E('Matrices take whole-number powers, like MatA^2 or MatA^-1');
                    const [r, c] = dims(a.mat);
                    if (r !== c) throw E('Powers need a square matrix');
                    let m = b < 0 ? LA.inv(a.mat) : a.mat, out = LA.ident(r);
                    for (let k = 0; k < Math.abs(b); k++) out = LA.mul(out, m);
                    return {mat: out};
                }
                default:
                    throw E(o === 'ˣ√' ? 'Roots need plain numbers' : '∠ works in the Complex app');
            }
        },
        neg: a => mapV(a, v => -v),
        post: (o, a) => {
            if (!isN(a)) throw E(o + ' needs a number');
            return R.post(o, a);
        },
        call: (f, A) => {
            if (['∫', 'd/dx', 'Σ', 'Π', 'Pol', 'Rec'].includes(f)) throw E(f + ' works in the Calculate app');
            return env => {
                const v = A.map(a => a(env)), x = v[0];
                const needMat = () => {
                    if (!isMat(x)) throw E(f + ' needs a matrix');
                    return x.mat;
                };
                switch (f) {
                    case 'det':
                        return LA.det(needMat());
                    case 'Trn':
                        return {mat: LA.trn(needMat())};
                    case 'Ref':
                        return {mat: LA.ech(needMat(), false)};
                    case 'Rref':
                        return {mat: LA.ech(needMat(), true)};
                    case 'Identity':
                        return {mat: LA.ident(x)};
                    case 'abs':
                        if (isVec(x)) return Math.hypot(...x.vec);
                        if (isMat(x)) return mapV(x, Math.abs);
                        break;
                    case 'DotP': {
                        const p = needVec(v[0], f), q = needVec(v[1], f);
                        if (p.length !== q.length) throw E('The sizes don’t match');
                        return p.reduce((s, t, i) => s + t * q[i], 0);
                    }
                    case 'CrossP': {
                        const p = needVec(v[0], f).slice(), q = needVec(v[1], f).slice();
                        if (p.length !== q.length) throw E('The sizes don’t match');
                        while (p.length < 3) {
                            p.push(0);
                            q.push(0);
                        }
                        return {vec: [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]};
                    }
                    case 'Angle': {
                        const p = needVec(v[0], f), q = needVec(v[1], f);
                        if (p.length !== q.length) throw E('The sizes don’t match');
                        const d = p.reduce((s, t, i) => s + t * q[i], 0), n = Math.hypot(...p) * Math.hypot(...q);
                        if (n === 0) throw E('A zero vector has no angle');
                        return fromR(Math.acos(Math.max(-1, Math.min(1, d / n))));
                    }
                    case 'UnitV': {
                        const p = needVec(x, f), n = Math.hypot(...p);
                        if (n === 0) throw E('A zero vector has no direction');
                        return {vec: p.map(t => t / n)};
                    }
                }
                if (v.some(q => !isN(q))) throw E(f + ' needs plain numbers');
                return realFn(f, v);
            };
        }
    };

    function evalLA(src) {
        const v = compile(src, LM)();
        const bad = x => !Number.isFinite(x);
        if (isN(v) ? bad(v) : isMat(v) ? v.mat.some(r => r.some(bad)) : isVec(v) ? v.vec.some(bad) : true) throw E('Result is too large or undefined');
        return v;
    }

    /* ---------- polynomials & linear systems ---------- */
    function polyRoots(co) { // co: highest degree first, real coefficients
        while (co.length && co[0] === 0) co = co.slice(1);
        const n = co.length - 1;
        if (n < 1) throw E('The leading coefficient can’t be 0');
        const a = co.map(c => c / co[0]);
        let z = Array.from({length: n}, (_, k) => C.pow(cx(0.4, 0.9), cx(k)));
        const ev = x => a.reduce((s, c) => C.add(C.mul(s, x), cx(c)), cx(0));
        for (let it = 0; it < 2000; it++) {
            let moved = 0;
            z = z.map((zi, i) => {
                let den = cx(1);
                z.forEach((zj, j) => {
                    if (i !== j) den = C.mul(den, C.sub(zi, zj));
                });
                const d = C.div(ev(zi), den);
                moved = Math.max(moved, C.abs(d));
                return C.sub(zi, d);
            });
            if (moved < 1e-15) break;
        }
        // polish with Newton
        const dco = a.slice(0, -1).map((c, i) => c * (n - i));
        const dev = x => dco.reduce((s, c) => C.add(C.mul(s, x), cx(c)), cx(0));
        z = z.map(r => {
            for (let k = 0; k < 3; k++) {
                const d = dev(r);
                if (C.abs(d) < 1e-300) break;
                r = C.sub(r, C.div(ev(r), d));
            }
            return r;
        });
        return z.map(r => {
            const s = Math.max(1, C.abs(r));
            return cx(clean(r.re, s * 1e4), Math.abs(r.im) < 1e-9 * s ? 0 : r.im);
        })
            .sort((p, q) => (p.im === 0) - (q.im === 0) || p.re - q.re || q.im - p.im);
    }

    function solveLinear(A, b) {
        const n = A.length, M = A.map((r, i) => r.concat([b[i]]));
        for (let i = 0; i < n; i++) {
            let p = i;
            for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
            if (Math.abs(M[p][i]) < 1e-12) {
                const r = LA.ech(M, true),
                    inconsistent = r.some(row => row.slice(0, n).every(v => Math.abs(v) < 1e-10) && Math.abs(row[n]) > 1e-10);
                throw E(inconsistent ? 'No solution' : 'Infinitely many solutions');
            }
            [M[p], M[i]] = [M[i], M[p]];
            for (let k = 0; k < n; k++) if (k !== i) {
                const f = M[k][i] / M[i][i];
                for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j];
            }
        }
        return M.map((r, i) => clean(r[n] / r[i], 1e3));
    }

    /* ---------- probability ---------- */
    function erf(x) {
        const ax = Math.abs(x);
        if (ax < 3) {
            let s = 0, t = x, n = 0;
            while (Math.abs(t) > 1e-17 * Math.abs(s) || n < 3) {
                s += t / (2 * n + 1);
                n++;
                t *= -x * x / n;
                if (n > 200) break;
            }
            return 2 / Math.sqrt(PI) * s;
        }
        return (x > 0 ? 1 : -1) * (1 - erfcCF(ax));
    }

    function erfcCF(x) { // continued fraction (Lentz) for erfc, x >= 3
        let f = x, C0 = x, D = 0;
        for (let n = 1; n < 300; n++) {
            const an = n / 2;
            D = x + an * D;
            D = 1 / D;
            C0 = x + an / C0;
            const d = C0 * D;
            f *= d;
            if (Math.abs(d - 1) < 1e-16) break;
        }
        return Math.exp(-x * x) / Math.sqrt(PI) / f;
    }

    const P = {
        normPdf: (x, s, m) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * PI)),
        normCdf: (lo, hi, s, m) => {
            const z = v => (v - m) / (s * Math.SQRT2);
            const cdf = v => (v === -Infinity ? 0 : v === Infinity ? 1 : z(v) < -3 ? erfcCF(-z(v)) / 2 : 0.5 * (1 + erf(z(v))));
            return cdf(hi) - cdf(lo);
        },
        invNorm(p, s, m) {
            if (!(p > 0 && p < 1)) throw E('Area must be between 0 and 1');
            const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
            const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
            const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
            const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
            let x;
            if (p < 0.02425) {
                const q = Math.sqrt(-2 * Math.log(p));
                x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
            } else if (p > 1 - 0.02425) {
                const q = Math.sqrt(-2 * Math.log(1 - p));
                x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
            } else {
                const q = p - 0.5, r = q * q;
                x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
            }
            for (let k = 0; k < 2; k++) {
                const e = P.normCdf(-Infinity, x, 1, 0) - p;
                x -= e / P.normPdf(x, 1, 0);
            }
            return m + s * x;
        },
        binPmf(x, n, p) {
            if (!Number.isInteger(x) || x < 0 || x > n) return 0;
            if (p === 0) return x === 0 ? 1 : 0;
            if (p === 1) return x === n ? 1 : 0;
            return Math.exp(lgamma(n + 1) - lgamma(x + 1) - lgamma(n - x + 1) + x * Math.log(p) + (n - x) * Math.log(1 - p));
        },
        poisPmf(x, l) {
            if (!Number.isInteger(x) || x < 0) return 0;
            if (l === 0) return x === 0 ? 1 : 0;
            return Math.exp(x * Math.log(l) - l - lgamma(x + 1));
        }
    };

    /* ---------- output formats ---------- */
    function frac(v, maxD = 100000) {
        if (!Number.isFinite(v) || Number.isInteger(v) || Math.abs(v) > 1e9) return null;
        const s = v < 0 ? -1 : 1, x = Math.abs(v);
        let h0 = 1, h1 = 0, k0 = 0, k1 = 1, y = x;
        for (let i = 0; i < 40; i++) {
            const a = Math.floor(y);
            [h0, h1] = [a * h0 + h1, h0];
            [k0, k1] = [a * k0 + k1, k0];
            if (k0 > maxD) return null;
            if (Math.abs(x - h0 / k0) < 2e-14 * Math.max(1, x)) return k0 === 1 ? null : [s * h0, k0];
            const r = y - a;
            if (r < 1e-12) return null;
            y = 1 / r;
        }
        return null;
    }

    const SQF = [];
    for (let k = 2; k < 200; k++) {
        let ok = true;
        for (let q = 2; q * q <= k; q++) if (k % (q * q) === 0) ok = false;
        if (ok) SQF.push(k);
    }
    const nearInt = (q, lim) => {
        const r = Math.round(q);
        return Math.abs(q - r) < 2e-14 * Math.max(1, Math.abs(q)) && Math.abs(r) <= lim ? r : null;
    };
    const minus = s => String(s).replace(/-/g, '−');
    const sigDigits = () => (S.numFmt.t === 'sci' && S.numFmt.n ? S.numFmt.n : 10);

    function sciParts(v, digits) {
        let [m, e] = v.toExponential(digits - 1).split('e');
        if (S.numFmt.t !== 'sci') m = m.replace(/\.?0+$/, '');
        return [m, parseInt(e, 10)];
    }

    const sciHtml = (m, e) => minus(m) + '<span class="x">×10<sup>' + minus(e) + '</sup></span>';

    function decHtml(v) {
        if (v === 0 || Object.is(v, -0)) return S.numFmt.t === 'fix' ? (0).toFixed(S.numFmt.n) : '0';
        const a = Math.abs(v), f = S.numFmt;
        if (f.t === 'sci') {
            const [m, e] = sciParts(v, f.n || 10);
            return sciHtml(m, e);
        }
        if (a >= 1e10 || (f.t === 'norm' && (f.n === 1 ? a < 0.01 : a < 1e-9))) {
            const [m, e] = sciParts(v, 10);
            return sciHtml(m, e);
        }
        if (f.t === 'fix') return minus(v.toFixed(f.n).replace(/^(-?)(\d+)/, (_, s, d) => s + Number(d).toLocaleString('en-US')));
        return minus(parseFloat(v.toPrecision(10)).toLocaleString('en-US', {maximumSignificantDigits: 10}));
    }

    const frHtml = (num, den) => '<span class="fr"><span>' + num + '</span><span>' + den + '</span></span>';

    function exactParts(v) {
        if (!Number.isFinite(v) || Number.isInteger(v) || Math.abs(v) > 1e9) return null;
        const f = frac(v);
        if (f) return {k: 'q', n: f[0], d: f[1]};
        for (const k of SQF) {
            const q = v / Math.sqrt(k), i = nearInt(q, 1e5);
            if (i !== null && i !== 0) return {k: 's', n: i, d: 1, r: k};
            const g = frac(q, 1000);
            if (g) return {k: 's', n: g[0], d: g[1], r: k};
        }
        const q = v / PI, i = nearInt(q, 1000);
        if (i !== null && i !== 0) return {k: 'p', n: i, d: 1};
        const g = frac(q, 1000);
        if (g) return {k: 'p', n: g[0], d: g[1]};
        return null;
    }

    function exactHtml(p, mixed) {
        const sg = p.n < 0 ? '−' : '', n = Math.abs(p.n);
        if (p.k === 'q') {
            if (mixed && n > p.d) {
                const w = Math.floor(n / p.d), r = n % p.d;
                return sg + w + '<span class="mxg"></span>' + frHtml(r, p.d);
            }
            return sg + frHtml(n, p.d);
        }
        const top = p.k === 's' ? (n === 1 ? '' : n) + '√<span class="rad">' + p.r + '</span>' : (n === 1 ? '' : n) + 'π';
        return sg + (p.d > 1 ? frHtml(top, p.d) : top);
    }

    function exactText(p) {
        const sg = p.n < 0 ? '-' : '', n = Math.abs(p.n);
        const top = p.k === 'q' ? String(n) : p.k === 's' ? (n === 1 ? '' : n) + '√' + p.r : (n === 1 ? '' : n) + 'π';
        return sg + (p.d > 1 ? (p.k === 'q' ? top : '(' + top + ')') + '/' + p.d : top);
    }

    function recurHtml(v) {
        const f = frac(v);
        if (!f) return null;
        let [n, d] = f;
        const sg = n < 0 ? '−' : '';
        n = Math.abs(n);
        let ip = Math.floor(n / d), r = n % d;
        const dg = [], seen = new Map();
        let start = -1;
        while (r !== 0 && dg.length < 60) {
            if (seen.has(r)) {
                start = seen.get(r);
                break;
            }
            seen.set(r, dg.length);
            r *= 10;
            dg.push(Math.floor(r / d));
            r %= d;
        }
        if (start < 0) return r === 0 ? null : null;
        const head = dg.slice(0, start).join(''), rep = dg.slice(start).join('');
        if (head.length + rep.length > 40) return null;
        return sg + ip.toLocaleString('en-US') + '.' + head + '<span class="ov">' + rep + '</span>';
    }

    function engHtml(v) {
        if (v === 0) return '0';
        let e = Math.floor(Math.log10(Math.abs(v)) / 3) * 3, m = v / Math.pow(10, e);
        m = parseFloat(m.toPrecision(10));
        if (Math.abs(m) >= 1000) {
            m /= 1000;
            e += 3;
        }
        return e === 0 ? minus(String(m)) : sciHtml(String(m), e);
    }

    function dmsHtml(v) {
        const sg = v < 0 ? '−' : '';
        let a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60),
            s = Math.round(((a - d) * 60 - m) * 60 * 100) / 100;
        if (s >= 60) {
            s -= 60;
            m++;
        }
        if (m >= 60) {
            m -= 60;
            d++;
        }
        return sg + d.toLocaleString('en-US') + '°' + m + '′' + s + '″';
    }

    function factHtml(v) {
        if (!Number.isInteger(v) || Math.abs(v) < 2 || Math.abs(v) > 1e10) return null;
        let n = Math.abs(v);
        const out = [];
        for (let p = 2; p * p <= n; p += p === 2 ? 1 : 2) {
            let k = 0;
            while (n % p === 0) {
                n /= p;
                k++;
            }
            if (k) out.push(p + (k > 1 ? '<sup>' + k + '</sup>' : ''));
        }
        if (n > 1) out.push(n);
        return (v < 0 ? '−' : '') + out.join('×');
    }

    function sciForce(v) {
        if (v === 0) return '0';
        const [m, e] = sciParts(v, 10);
        return sciHtml(m, e);
    }

    const snap = v => {
        const r = Math.round(v);
        return Math.abs(v - r) < 1e-12 * Math.max(1, Math.abs(v)) ? r : v;
    };

    function fmt(v, f = 'std') {
        if (isN(v)) v = snap(v);
        if (v && v.pair) return v.pair.map(([k, x]) => k + ' = ' + fmt(x, f === 'std' ? 'dec' : f)).join('<span class="pairsep"></span>');
        if (!isN(v)) return '';
        switch (f) {
            case 'std': {
                if (S.numFmt.t !== 'norm') return decHtml(v);
                const p = exactParts(v);
                return p ? exactHtml(p, S.fracType === 'mix') : decHtml(v);
            }
            case 'imp':
            case 'mix': {
                const q = frac(v);
                return q ? exactHtml({k: 'q', n: q[0], d: q[1]}, f === 'mix') : decHtml(v);
            }
            case 'rec':
                return recurHtml(v) || decHtml(v);
            case 'sci':
                return sciForce(v);
            case 'eng':
                return engHtml(v);
            case 'dms':
                return dmsHtml(v);
            case 'fact':
                return factHtml(v) || decHtml(v);
            default:
                return decHtml(v);
        }
    }

    const toText = html => html.replace(/<span class="fr"><span>(.*?)<\/span><span>(.*?)<\/span><\/span>/g, '($1)/($2)').replace(/<sup>/g, '^').replace(/<span class="mxg"><\/span>/g, ' ').replace(/<span class="pairsep"><\/span>/g, ', ').replace(/<span class="ov">(.*?)<\/span>/g, '($1)').replace(/<[^>]+>/g, '').replace(/\((\d+)\)\/\((\d+)\)/g, '$1/$2').replace(/−/g, '-').replace(/,(?=\d{3})/g, '');

    function cfmt(z, f = 'std', mode = S.cplx) {
        if (mode === 'polar') {
            const r = C.abs(z);
            if (r === 0) return '0';
            return fmt(r, f) + '<span class="ang">∠</span>' + fmt(fromR(C.arg(z)), S.ang === 'rad' ? f : 'dec');
        }
        if (z.im === 0) return fmt(z.re, f);
        const ai = Math.abs(z.im), aiH = fmt(ai, f), im = (aiH === '1' ? '' : aiH) + '<i>i</i>';
        if (z.re === 0) return (z.im < 0 ? '−' : '') + im;
        return fmt(z.re, f) + (z.im < 0 ? ' − ' : ' + ') + im;
    }

    function mfmt(v, f = 'std') {
        if (isN(v)) return fmt(v, f);
        const rows = isMat(v) ? v.mat : [v.vec];
        return '<table class="mtx' + (isVec(v) ? ' vec' : '') + '">' + rows.map(r => '<tr>' + r.map(x => '<td>' + fmt(x, f) + '</td>').join('') + '</tr>').join('') + '</table>';
    }

    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const pretty = s => esc(s).replace(/\*/g, '×').replace(/\//g, '÷').replace(/(^|[^ᴇ])-/g, (m, a) => a + '−').replace(/(^|[^ᴇ])-/g, (m, a) => a + '−').replace(/d÷dx/g, 'd/dx').replace(/(\d+(?:\.\d+)?|\))?ˣ√/g, (m, n) => (n && n !== ')' ? '<sup class="ri">' + n + '</sup>√' : (n || '') + '<sup class="ri">x</sup>√')).replace(/\b(Ans|MatAns|VctAns|Mat[A-D]|Vct[A-D])\b/g, '<span class="an">$1</span>');
    const plain = v => String(parseFloat(v.toPrecision(12))).replace(/e\+?/, 'ᴇ');

    window.Calc = {
        S,
        E,
        lex,
        compile,
        evaluate,
        fn,
        evalComplex,
        evalLA,
        fmt,
        cfmt,
        mfmt,
        toText,
        frac,
        exactParts,
        exactText,
        decHtml,
        plain,
        pretty,
        esc,
        toR,
        fromR,
        C,
        cx,
        LA,
        polyRoots,
        solveLinear,
        P,
        gamma,
        lgamma,
        integrate,
        deriv,
        clean
    };
})();