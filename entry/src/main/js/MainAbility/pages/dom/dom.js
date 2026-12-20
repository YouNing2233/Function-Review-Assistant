import router from '@system.router';
// ===== 解析与数值分析引擎（与 result/fill/proof 同源） =====
function normalizeExpr(expr) {
var s = expr ? ('' + expr) : '';
s = s.split(' ').join('').split('\n').join('').split('\r').join('').split('\t').join('');
s = s.split('（').join('(').split('）').join(')').split('［').join('[').split('］').join(']');
s = s.split('＝').join('=').split('，').join(',').split('．').join('.');
s = s.split('−').join('-').split('–').join('-').split('—').join('-');
s = s.split('×').join('*').split('·').join('*').split('÷').join('/').split('／').join('/');
s = s.split('²').join('^2').split('³').join('^3');
s = s.split('**').join('^');
s = s.split('√（').join('√(');
if (s.indexOf('f(x)=') === 0) { s = s.slice(5); }
if (s.indexOf('F(x)=') === 0) { s = s.slice(5); }
if (s.indexOf('y=') === 0) { s = s.slice(2); }
if (s.indexOf('Y=') === 0) { s = s.slice(2); }
return s;
}
function parseBound(s) {
var t = ('' + s).split(' ').join('').split('−').join('-');
if (t === '∞' || t === '+∞' || t === 'inf' || t === '+inf' || t === 'INF') { return Infinity; }
if (t === '-∞' || t === '-inf' || t === '-INF') { return -Infinity; }
if (t === '') { return NaN; }
var v = +t;
return v;
}
function parseIntervals(d) {
if (!d) { return null; }
if (d === 'R' || d === 'r') {
return [{ lo: -Infinity, hi: Infinity, lc: false, hc: false }];
}
var parts = d.split('∪');
var out = [];
var i = 0;
for (i = 0; i < parts.length; i++) {
var p = parts[i];
if (p.length < 5) { return null; }
var c0 = p.charAt(0);
var c1 = p.charAt(p.length - 1);
if ((c0 !== '(' && c0 !== '[') || (c1 !== ')' && c1 !== ']')) { return null; }
var inner = p.substring(1, p.length - 1);
var ci = inner.indexOf(',');
if (ci <= 0 || ci >= inner.length - 1) { return null; }
var loS = inner.substring(0, ci);
var hiS = inner.substring(ci + 1);
if (hiS.indexOf(',') >= 0 || loS.indexOf(',') >= 0) { return null; }
var lo = parseBound(loS);
var hi = parseBound(hiS);
if (lo !== lo || hi !== hi) { return null; }
if (lo === Infinity || hi === -Infinity || lo >= hi) { return null; }
var lc = (c0 === '[');
var hc = (c1 === ']');
if (lo === -Infinity) { lc = false; }
if (hi === Infinity) { hc = false; }
out.push({ lo: lo, hi: hi, lc: lc, hc: hc });
}
return out.length > 0 ? out : null;
}
function splitExprDomain(expr) {
var s = normalizeExpr(expr);
var i = 0;
for (i = 1; i < s.length; i++) {
var c = s.charAt(i);
if (c === '(' || c === '[') {
var rest = s.substring(i);
var ints = parseIntervals(rest);
if (ints) {
var left = s.substring(0, i);
if (left !== '') {
return { expr: left, domText: rest, domInts: ints };
}
}
}
if (c === '∈') {
var l = s.substring(0, i);
var r = s.substring(i + 1);
var ints2 = parseIntervals(r);
if (ints2 && l !== '') {
return { expr: l, domText: r, domInts: ints2 };
}
}
}
return { expr: s, domText: '', domInts: null };
}
function tokenize(s) {
var toks = [];
var i = 0;
var n = s.length;
while (i < n) {
var c = s.charAt(i);
if (c === ' ') { i++; continue; }
if ((c >= '0' && c <= '9') || c === '.') {
var j = i;
var dot = 0;
while (j < n) {
var d = s.charAt(j);
if (d >= '0' && d <= '9') { j++; }
else if (d === '.' && dot === 0) { dot = 1; j++; }
else { break; }
}
var num = +s.substring(i, j);
if (num !== num) { return { err: '数字写法有误' }; }
toks.push({ t: 'num', v: num });
i = j;
continue;
}
if (c === 'x' || c === 'X') { toks.push({ t: 'x' }); i++; continue; }
if (c === '+' || c === '-' || c === '*' || c === '/' || c === '^' || c === '(' || c === ')' || c === '√') {
toks.push({ t: c });
i++;
continue;
}
return { err: '不支持的符号「' + c + '」' };
}
return { toks: toks };
}
function pPeek(p) {
if (p.pos < p.toks.length) { return p.toks[p.pos]; }
return null;
}
function pNext(p) {
var t = p.toks[p.pos];
p.pos++;
return t;
}
function pStartsPrimary(t) {
if (!t) { return false; }
return t.t === 'num' || t.t === 'x' || t.t === '(' || t.t === '√';
}
function pExpr(p) {
var node = pTerm(p);
if (!node) { return null; }
while (true) {
var t = pPeek(p);
if (t && (t.t === '+' || t.t === '-')) {
pNext(p);
var r = pTerm(p);
if (!r) { return null; }
node = { t: 'op', op: t.t, l: node, r: r };
} else {
break;
}
}
return node;
}
function pTerm(p) {
var node = pUnary(p);
if (!node) { return null; }
while (true) {
var t = pPeek(p);
if (t && (t.t === '*' || t.t === '/')) {
pNext(p);
var r = pUnary(p);
if (!r) { return null; }
node = { t: 'op', op: t.t, l: node, r: r };
} else if (t && pStartsPrimary(t)) {
var r2 = pUnary(p);
if (!r2) { return null; }
node = { t: 'op', op: '*', l: node, r: r2 };
} else {
break;
}
}
return node;
}
function pUnary(p) {
var t = pPeek(p);
if (t && (t.t === '-' || t.t === '+')) {
pNext(p);
var a = pUnary(p);
if (!a) { return null; }
if (t.t === '-') { return { t: 'neg', a: a }; }
return a;
}
return pPower(p);
}
function pPower(p) {
var base = pAtom(p);
if (!base) { return null; }
var t = pPeek(p);
if (t && t.t === '^') {
pNext(p);
var ex = pUnary(p);
if (!ex) { return null; }
return { t: 'op', op: '^', l: base, r: ex };
}
return base;
}
function pAtom(p) {
var t = pPeek(p);
if (!t) { return null; }
if (t.t === 'num') { pNext(p); return { t: 'num', v: t.v }; }
if (t.t === 'x') { pNext(p); return { t: 'x' }; }
if (t.t === '(') {
pNext(p);
var e = pExpr(p);
if (!e) { return null; }
var c = pPeek(p);
if (!c || c.t !== ')') { return null; }
pNext(p);
return e;
}
if (t.t === '√') {
pNext(p);
var rad = pUnary(p);
if (!rad) { return null; }
return { t: 'sqrt', a: rad };
}
return null;
}
function parseExprText(s) {
if (!s) { return { ast: null, err: '解析式为空' }; }
var tk = tokenize(s);
if (tk.err) { return { ast: null, err: tk.err }; }
if (tk.toks.length === 0) { return { ast: null, err: '解析式为空' }; }
var p = { toks: tk.toks, pos: 0 };
var ast = pExpr(p);
if (!ast) { return { ast: null, err: '语法有误，检查括号或运算符' }; }
if (p.pos !== p.toks.length) { return { ast: null, err: '语法有误，有多余字符' }; }
return { ast: ast, err: '' };
}
function powNum(a, b) {
if (b === Math.floor(b) && b > -60 && b < 60) { return Math.pow(a, b); }
if (a < 0) { return NaN; }
return Math.pow(a, b);
}
function evalAst(node, x) {
if (!node) { return NaN; }
if (node.t === 'num') { return node.v; }
if (node.t === 'x') { return x; }
if (node.t === 'neg') { return -evalAst(node.a, x); }
if (node.t === 'sqrt') {
var a = evalAst(node.a, x);
if (a < 0) { return NaN; }
return Math.sqrt(a);
}
var l = evalAst(node.l, x);
var r = evalAst(node.r, x);
if (node.op === '+') { return l + r; }
if (node.op === '-') { return l - r; }
if (node.op === '*') { return l * r; }
if (node.op === '/') { return l / r; }
if (node.op === '^') { return powNum(l, r); }
return NaN;
}
function isDef(ast, x) {
var v = evalAst(ast, x);
return (typeof v === 'number') && (v === v) && (v !== Infinity) && (v !== -Infinity);
}
function numStr(v) {
if (v === 0) { return '0'; }
if (v === Infinity) { return '+∞'; }
if (v === -Infinity) { return '-∞'; }
var av = v < 0 ? -v : v;
var s;
if (av >= 0.0001 && av < 10000000 && v !== Math.floor(v)) {
s = '' + (Math.round(v * 10000) / 10000);
} else {
s = '' + v;
}
return s.split('-').join('−');
}
function fmtB(v) {
if (v === Infinity) { return '+∞'; }
if (v === -Infinity) { return '−∞'; }
return numStr(v);
}
function domainText(ints) {
if (!ints || ints.length === 0) { return '∅'; }
var i = 0;
if (ints.length === 1 && ints[0].lo === -Infinity && ints[0].hi === Infinity) { return 'R'; }
if (ints.length === 2 && ints[0].lo === -Infinity && ints[1].hi === Infinity &&
ints[0].hi === ints[1].lo && !ints[0].hc && !ints[1].lc) {
return '{x|x≠' + fmtB(ints[0].hi) + '}';
}
var s = '';
for (i = 0; i < ints.length; i++) {
var it = ints[i];
s = s + (it.lc ? '[' : '(') + fmtB(it.lo) + ',' + fmtB(it.hi) + (it.hc ? ']' : ')');
if (i < ints.length - 1) { s = s + '∪'; }
}
return s;
}
function sampleValues() {
var arr = [];
var small = [0.000001, 0.000002, 0.000005, 0.00001, 0.00002, 0.00005, 0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05];
var big = [50, 100, 1000, 10000, 1000000, 1000000000];
var i, k, v;
arr.push(0);
for (i = 0; i < small.length; i++) {
arr.push(small[i]);
arr.push(-small[i]);
}
for (k = 0; k <= 400; k++) {
v = k * 0.05;
arr.push(v);
arr.push(-v);
}
for (i = 0; i < big.length; i++) {
arr.push(big[i]);
arr.push(-big[i]);
}
arr.sort(function(a, b) { return a - b; });
return arr;
}
function refineBoundary(ast, u, v) {
var i;
var mid;
for (i = 0; i < 70; i++) {
mid = (u + v) / 2;
if (mid === u || mid === v) { break; }
if (isDef(ast, mid)) { v = mid; } else { u = mid; }
}
return (u + v) / 2;
}
function snapNum(b) {
if (b !== b) { return b; }
var best = b;
var bestQ = 1000000000;
var q, p, c, err, tol;
tol = 0.000001 * (Math.abs(b) + 1);
for (q = 1; q <= 12; q++) {
p = Math.round(b * q);
c = p / q;
err = Math.abs(c - b);
if (err < tol && q < bestQ) {
bestQ = q;
best = c;
}
}
return best;
}
function computeDomain(ast) {
var s = sampleValues();
var n = s.length;
var flags = [];
var i;
for (i = 0; i < n; i++) { flags.push(isDef(ast, s[i])); }
var ints = [];
i = 0;
while (i < n) {
if (!flags[i]) { i++; continue; }
var j = i;
while (j + 1 < n && flags[j + 1]) { j++; }
var lo, lc, hi, hc;
if (i === 0) {
lo = -Infinity;
lc = false;
} else {
lo = snapNum(refineBoundary(ast, s[i - 1], s[i]));
lc = isDef(ast, lo);
}
if (j === n - 1) {
hi = Infinity;
hc = false;
} else {
hi = snapNum(refineBoundary(ast, s[j + 1], s[j]));
hc = isDef(ast, hi);
}
if (lo === hi) {
if (lc && hc) { ints.push({ lo: lo, hi: hi, lc: true, hc: true }); }
} else if (lo < hi) {
ints.push({ lo: lo, hi: hi, lc: lc, hc: hc });
}
i = j + 1;
}
return ints;
}
function isSubsetInts(userInts, natInts) {
var i = 0;
var j = 0;
for (i = 0; i < userInts.length; i++) {
var u = userInts[i];
var ok = false;
for (j = 0; j < natInts.length; j++) {
var n = natInts[j];
var loOk = (u.lo > n.lo) || (u.lo === n.lo && (n.lc || !u.lc));
var hiOk = (u.hi < n.hi) || (u.hi === n.hi && (n.hc || !u.hc));
if (loOk && hiOk) { ok = true; break; }
}
if (!ok) { return false; }
}
return true;
}
function ivInDomain(domInts, lo, hi) {
var i = 0;
for (i = 0; i < domInts.length; i++) {
var it = domInts[i];
if (lo >= it.lo && hi <= it.hi) {
if (lo === it.lo && hi === it.hi && lo === hi) { continue; }
return true;
}
}
return false;
}
function inAnyInterval(ints, x) {
var i = 0;
for (i = 0; i < ints.length; i++) {
var it = ints[i];
var loOk = (x > it.lo) || (x === it.lo && it.lc);
var hiOk = (x < it.hi) || (x === it.hi && it.hc);
if (loOk && hiOk) { return true; }
}
return false;
}
function mapT(t, lo, hi) {
var fLo = (lo !== -Infinity);
var fHi = (hi !== Infinity);
if (fLo && fHi) { return lo + (hi - lo) * t; }
if (fLo) { return lo + t / (1 - t); }
if (fHi) { return hi - (1 - t) / t; }
return t / (1 - t) - (1 - t) / t;
}
function precOf(n) {
if (!n) { return 0; }
if (n.t === 'op') {
if (n.op === '+' || n.op === '-') { return 1; }
if (n.op === '*' || n.op === '/') { return 2; }
if (n.op === '^') { return 4; }
}
if (n.t === 'neg') { return 3; }
if (n.t === 'sqrt') { return 5; }
return 6;
}
function astStr(n, neg) {
if (!n) { return ''; }
if (n.t === 'num') { return numStr(n.v); }
if (n.t === 'x') { return neg ? '(−x)' : 'x'; }
if (n.t === 'neg') {
return '−' + astSub(n.a, 3, neg);
}
if (n.t === 'sqrt') {
return '√' + astSub(n.a, 5, neg);
}
var p = precOf(n);
var l, r;
if (n.op === '^') {
l = astSub(n.l, 6, neg);
r = astSub(n.r, 5, neg);
} else if (n.op === '*') {
l = astSub(n.l, 2, neg);
r = astSub(n.r, 3, neg);
} else if (n.op === '/') {
l = astSub(n.l, 2, neg);
r = astSub(n.r, 4, neg);
} else if (n.op === '-') {
l = astSub(n.l, 1, neg);
r = astSub(n.r, 2, neg);
} else {
l = astSub(n.l, 1, neg);
r = astSub(n.r, 2, neg);
}
var opTxt = n.op;
if (n.op === '*') { opTxt = '·'; }
if (n.op === '-') { opTxt = '−'; }
return l + opTxt + r;
}
function astSub(c, minPrec, neg) {
var cprec = precOf(c);
var s = astStr(c, neg);
if (cprec < minPrec) { return '(' + s + ')'; }
return s;
}
function shorten(s, n) {
if (!s) { return ''; }
if (s.length <= n) { return s; }
return s.slice(0, n - 1) + '…';
}
function readParams() {
if (typeof router.getParams === 'function') {
try {
return router.getParams();
} catch (e) {
return null;
}
}
return null;
}
// ===== 求定义域：列条件 → 取交集 → 结论 =====
function nodeHasX(n) {
if (!n) { return false; }
if (n.t === 'x') { return true; }
if (n.t === 'num') { return false; }
if (n.t === 'neg' || n.t === 'sqrt') { return nodeHasX(n.a); }
return nodeHasX(n.l) || nodeHasX(n.r);
}
function listJoin(arr, sep) {
var s = '';
var i;
for (i = 0; i < arr.length; i++) { s = s + (i > 0 ? sep : '') + arr[i]; }
return s;
}
function supFmt(s) {
return s.split('^2').join('²').split('^3').join('³').split('^4').join('⁴');
}
function condAdd(out, s) {
var i;
for (i = 0; i < out.length; i++) {
if (out[i] === s) { return; }
}
out.push(s);
}
function condCollect(n, out) {
if (!n) { return; }
if (n.t === 'num' || n.t === 'x') { return; }
if (n.t === 'neg') {
condCollect(n.a, out);
return;
}
if (n.t === 'sqrt') {
condCollect(n.a, out);
condAdd(out, '被开方数 ' + supFmt(astStr(n.a, false)) + ' ≥ 0');
return;
}
if (n.t === 'op') {
if (n.op === '^') {
condCollect(n.l, out);
if (nodeHasX(n.r)) {
condCollect(n.r, out);
return;
}
var ev = evalAst(n.r, 0);
if (ev === ev && ev !== Infinity && ev !== -Infinity) {
if (ev < 0) {
condAdd(out, '底数 ' + supFmt(astStr(n.l, false)) + ' ≠ 0');
} else if (ev !== Math.floor(ev)) {
condAdd(out, '底数 ' + supFmt(astStr(n.l, false)) + ' ≥ 0');
}
}
return;
}
condCollect(n.l, out);
condCollect(n.r, out);
if (n.op === '/' && nodeHasX(n.r)) {
condAdd(out, '分母 ' + supFmt(astStr(n.r, false)) + ' ≠ 0');
}
}
}
function setSteps(pg, A, B, C) {
var i;
for (i = 0; i < 6; i++) {
var k = i + 1;
pg['h' + k] = i < A.length;
pg['a' + k] = i < A.length ? A[i] : '';
pg['b' + k] = i < B.length ? B[i] : '';
pg['c' + k] = i < C.length ? C[i] : false;
}
}
export default {
data: {
expr: '',
pageTitle: '求定义域 · 逐步求解',
yourInput: '',
h1: false, h2: false, h3: false, h4: false, h5: false, h6: false,
c1: false, c2: false, c3: false, c4: false, c5: false, c6: false,
a1: '', a2: '', a3: '', a4: '', a5: '', a6: '',
b1: '', b2: '', b3: '', b4: '', b5: '', b6: '',
v1: '',
v2: ''
},
onInit: function() {
var p = readParams();
var expr = (p && p.expr !== undefined && p.expr !== null) ? ('' + p.expr) : (this.expr || '');
this.expr = expr;
this.pageTitle = '求定义域 · 逐步求解';
var A = [], B = [], C = [];
var info = splitExprDomain(expr);
var parsed = parseExprText(info.expr);
if (!parsed.ast) {
this.yourInput = '你输入：' + shorten(expr === '' ? '（空）' : expr, 22);
A.push('1 检查输入 解析式有误：' + parsed.err);
B.push('');
C.push(false);
this.v1 = '无法求定义域';
this.v2 = '返回检查解析式后再试';
setSteps(this, A, B, C);
return;
}
this.yourInput = 'f(x) = ' + shorten(astStr(parsed.ast, false), 20);
var natInts = computeDomain(parsed.ast);
var conds = [];
condCollect(parsed.ast, conds);
var hasTail = (info.domText !== '');
if (natInts.length === 0) {
A.push('1 看结构 解析式对任何实数都无意义');
B.push('如偶次根式被开方数恒为负');
C.push(true);
this.v1 = '定义域为空集 ∅';
this.v2 = '不存在使解析式有意义的实数 x';
} else if (conds.length === 0) {
A.push('1 看结构 整式：无分母、无偶次根式');
B.push('对任意实数 x，解析式都有意义');
C.push(true);
A.push('2 结论 定义域为 R（全体实数）');
B.push('区间表示 (−∞, +∞)');
C.push(true);
this.v1 = '定义域 R';
this.v2 = hasTail ? '只按解析式本身求自然定义域' : '对任意实数 x 都有意义';
} else {
var condStr = '';
var i;
for (i = 0; i < conds.length; i++) {
condStr = condStr + (i > 0 ? '；' : '') + conds[i];
}
var domTxt = domainText(natInts);
var hasRad = false, hasDen = false, hasBase = false;
for (i = 0; i < conds.length; i++) {
if (conds[i].indexOf('被开方数') === 0) { hasRad = true; }
else if (conds[i].indexOf('分母') === 0) { hasDen = true; }
else if (conds[i].indexOf('底数') === 0) { hasBase = true; }
}
var v2p = [];
if (hasRad) { v2p.push('被开方数≥0'); }
if (hasDen) { v2p.push('分母≠0'); }
if (hasBase) { v2p.push('底数满足条件'); }
v2p.push('取交集');
A.push('1 列条件 使解析式有意义的条件：');
B.push(condStr);
C.push(true);
A.push('2 解条件 联立上述条件，取公共部分');
B.push('得 x ∈ ' + shorten(domTxt, 26));
C.push(true);
A.push('3 结论 定义域为 ' + shorten(domTxt, 22));
B.push(hasTail ? '只按解析式本身求自然定义域' : '使解析式有意义的 x 的集合');
C.push(true);
this.v1 = '定义域 ' + shorten(domTxt, 22);
this.v2 = hasTail ? '已忽略输入的定义域段，只求自然定义域' : listJoin(v2p, '，');
}
setSteps(this, A, B, C);
},
onBack: function() {
router.replace({ uri: 'pages/index/index', params: { mode: 'dom' } });
},
onHome: function() {
router.replace({ uri: 'pages/home/home' });
}
};
