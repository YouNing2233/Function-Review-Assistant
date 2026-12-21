import router from '@system.router';

// ===== 解析与数值分析引擎（ES5，无正则/无箭头函数） =====
function normalizeExpr(expr) {
  var s = expr ? ('' + expr) : '';
  s = s.split(' ').join('').split('\n').join('').split('\r').join('').split('\t').join('');
  s = s.split('（').join('(').split('）').join(')').split('［').join('[').split('］').join(']');
  s = s.split('｛').join('{').split('｝').join('}').split('；').join(';').split('，').join(',').split('．').join('.');
  s = s.split('｜').join('|');
  s = s.split('≥').join('>=').split('≤').join('<=').split('＞').join('>').split('＜').join('<').split('＝').join('=');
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

function splitExprDomain(expr, domParam) {
  var s = normalizeExpr(expr);
  var legacy = { expr: s, domText: '', domInts: null };
  var i;
  for (i = 1; i < s.length; i++) {
    var c = s.charAt(i);
    if (c === '(' || c === '[') {
      var rest = s.substring(i);
      var ints = parseIntervals(rest);
      if (ints) {
        var left = s.substring(0, i);
        if (left !== '') {
          legacy = { expr: left, domText: rest, domInts: ints };
          break;
        }
      }
    }
    if (c === '∈') {
      var l = s.substring(0, i);
      var r = s.substring(i + 1);
      var ints2 = parseIntervals(r);
      if (ints2 && l !== '') {
        legacy = { expr: l, domText: r, domInts: ints2 };
        break;
      }
    }
  }
  if (domParam !== undefined && domParam !== null) {
    var dt = strTrim('' + domParam);
    if (dt === '') {
      return { expr: legacy.expr, domText: '', domInts: null, domErr: '' };
    }
    var ui = parseUserDomain(dt);
    if (!ui) {
      return { expr: legacy.expr, domText: dt, domInts: null, domErr: '定义域写法有误：' + dt };
    }
    return { expr: legacy.expr, domText: domainText(ui), domInts: ui, domErr: '' };
  }
  return { expr: legacy.expr, domText: legacy.domText, domInts: legacy.domInts, domErr: '' };
}

function parseUserDomain(d) {
  var s = normalizeExpr(d);
  if (!s) { return null; }
  if (s === 'R' || s === 'r') { return [{ lo: -Infinity, hi: Infinity, lc: false, hc: false }]; }
  if (s.indexOf('x∈') === 0) { s = s.substring(2); }
  var ints = parseIntervals(s);
  if (ints) { return ints; }
  var pi = parseCondText(s);
  if (pi && pi.ints) { return pi.ints; }
  return null;
}

function collectParams(n, out) {
  if (!out) { out = []; }
  if (!n) { return out; }
  if (n.t === 'par') {
    if (out.indexOf(n.name) < 0) { out.push(n.name); }
    return out;
  }
  if (n.t === 'neg' || n.t === 'sqrt' || n.t === 'abs') {
    return collectParams(n.a, out);
  }
  if (n.t === 'piece') {
    var i;
    for (i = 0; i < n.br.length; i++) { collectParams(n.br[i].e, out); }
    return out;
  }
  if (n.t === 'op') {
    collectParams(n.l, out);
    collectParams(n.r, out);
  }
  return out;
}

function parseParamEnv(text) {
  var env = {};
  var s = normalizeExpr(text);
  if (!s) { return env; }
  var parts = s.split(',');
  var i;
  for (i = 0; i < parts.length; i++) {
    var seg = strTrim(parts[i]);
    if (seg === '') { continue; }
    var eq = seg.indexOf('=');
    if (eq <= 0) { continue; }
    var name = strTrim(seg.substring(0, eq)).toLowerCase();
    var valTxt = strTrim(seg.substring(eq + 1));
    if (name.length !== 1 || name < 'a' || name > 'z' || name === 'x') { continue; }
    var pe = parseExprText(valTxt);
    if (!pe.ast) { continue; }
    var val = evalAst(pe.ast, 0, {});
    if (val === val && val !== Infinity && val !== -Infinity) { env[name] = val; }
  }
  return env;
}

function bindAst(n, env) {
  if (!n) { return n; }
  if (n.t === 'par') {
    var v = 1;
    if (env && env[n.name] !== undefined) { v = env[n.name]; }
    return { t: 'num', v: v };
  }
  if (n.t === 'neg' || n.t === 'sqrt' || n.t === 'abs') {
    return { t: n.t, a: bindAst(n.a, env) };
  }
  if (n.t === 'piece') {
    var brs = [];
    var i;
    for (i = 0; i < n.br.length; i++) {
      brs.push({ e: bindAst(n.br[i].e, env), ints: n.br[i].ints });
    }
    return { t: 'piece', br: brs };
  }
  if (n.t === 'op') {
    return { t: 'op', op: n.op, l: bindAst(n.l, env), r: bindAst(n.r, env) };
  }
  return n;
}

function applyParams(ast, text) {
  var names = collectParams(ast, []);
  var env = parseParamEnv(text);
  var defs = [];
  var i;
  for (i = 0; i < names.length; i++) {
    if (env[names[i]] === undefined) {
      env[names[i]] = 1;
      defs.push(names[i]);
    }
  }
  return { ast: bindAst(ast, env), names: names, defs: defs, env: env };
}

function astHas(n, tp) {
  if (!n) { return false; }
  if (n.t === tp) { return true; }
  if (n.t === 'neg' || n.t === 'sqrt' || n.t === 'abs') { return astHas(n.a, tp); }
  if (n.t === 'piece') {
    var i;
    for (i = 0; i < n.br.length; i++) { if (astHas(n.br[i].e, tp)) { return true; } }
    return false;
  }
  if (n.t === 'op') { return astHas(n.l, tp) || astHas(n.r, tp); }
  return false;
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
    if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')) {
      var lc = c.toLowerCase();
      if (lc === 'a' && i + 2 < n) {
        var w = s.substring(i, i + 3).toLowerCase();
        if (w === 'abs') { toks.push({ t: 'absfn' }); i += 3; continue; }
      }
      toks.push({ t: 'par', name: lc });
      i++;
      continue;
    }
    if (c === '|') { toks.push({ t: '|' }); i++; continue; }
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
  return t.t === 'num' || t.t === 'x' || t.t === '(' || t.t === '√' || t.t === '|' || t.t === 'par' || t.t === 'absfn';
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
    } else if (t && pStartsPrimary(t) && !(t.t === '|' && p.inBar > 0)) {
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
  if (t.t === 'par') { pNext(p); return { t: 'par', name: t.name }; }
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
  if (t.t === '|') {
    pNext(p);
    if (!p.inBar) { p.inBar = 0; }
    p.inBar++;
    var e1 = pExpr(p);
    p.inBar--;
    if (!e1) { return null; }
    var bar = pPeek(p);
    if (!bar || bar.t !== '|') { return null; }
    pNext(p);
    return { t: 'abs', a: e1 };
  }
  if (t.t === 'absfn') {
    pNext(p);
    var lp = pPeek(p);
    if (!lp || lp.t !== '(') { return null; }
    pNext(p);
    var e2 = pExpr(p);
    if (!e2) { return null; }
    var rp = pPeek(p);
    if (!rp || rp.t !== ')') { return null; }
    pNext(p);
    return { t: 'abs', a: e2 };
  }
  return null;
}

function strTrim(s) {
  var a = 0;
  var b = s.length;
  while (a < b && s.charAt(a) === ' ') { a++; }
  while (b > a && s.charAt(b - 1) === ' ') { b--; }
  return s.substring(a, b);
}

function parseCondText(cond) {
  var c = normalizeExpr(cond);
  if (c.indexOf('x') < 0 && c.indexOf('X') < 0) { return { err: '条件中缺少 x：' + cond }; }
  var ix = c.indexOf('x');
  if (ix < 0) { ix = c.indexOf('X'); }
  var ix2 = c.indexOf('x', ix + 1);
  if (ix2 >= 0) { return { err: '条件只能含一个 x：' + cond }; }
  ix2 = c.indexOf('X', ix + 1);
  if (ix2 >= 0) { return { err: '条件只能含一个 x：' + cond }; }
  var ii = c.indexOf('∈');
  if (ii >= 0) {
    var lx = c.substring(0, ii);
    var rx = c.substring(ii + 1);
    if (lx !== 'x' && lx !== 'X') { return { err: '条件写法有误：' + cond }; }
    var ints = parseIntervals(rx);
    if (!ints) { return { err: '区间写法有误：' + cond }; }
    return { ints: ints };
  }
  var leftS = strTrim(c.substring(0, ix));
  var rightS = strTrim(c.substring(ix + 1));
  var cv = NaN;
  var lo = -Infinity;
  var hi = Infinity;
  var lc = false;
  var hc = false;
  function constOf(s) {
    if (s === '') { return NaN; }
    return parseBound(s);
  }
  function opHead(s) {
    if (s.indexOf('<=') === 0) { return { op: '<=', rest: strTrim(s.substring(2)) }; }
    if (s.indexOf('>=') === 0) { return { op: '>=', rest: strTrim(s.substring(2)) }; }
    if (s.charAt(0) === '<') { return { op: '<', rest: strTrim(s.substring(1)) }; }
    if (s.charAt(0) === '>') { return { op: '>', rest: strTrim(s.substring(1)) }; }
    if (s.charAt(0) === '=') { return { op: '=', rest: strTrim(s.substring(1)) }; }
    return null;
  }
  function opTail(s) {
    var n = s.length;
    if (n >= 2 && s.substring(n - 2) === '<=') { return { op: '<=', rest: strTrim(s.substring(0, n - 2)) }; }
    if (n >= 2 && s.substring(n - 2) === '>=') { return { op: '>=', rest: strTrim(s.substring(0, n - 2)) }; }
    if (s.charAt(n - 1) === '<') { return { op: '<', rest: strTrim(s.substring(0, n - 1)) }; }
    if (s.charAt(n - 1) === '>') { return { op: '>', rest: strTrim(s.substring(0, n - 1)) }; }
    if (s.charAt(n - 1) === '=') { return { op: '=', rest: strTrim(s.substring(0, n - 1)) }; }
    return null;
  }
  if (leftS === '' && rightS !== '') {
    var ph = opHead(rightS);
    if (!ph) { return { err: '条件写法有误：' + cond }; }
    cv = constOf(ph.rest);
    if (cv !== cv) { return { err: '条件端点有误：' + cond }; }
    if (ph.op === '<=') { hi = cv; hc = true; }
    else if (ph.op === '<') { hi = cv; hc = false; }
    else if (ph.op === '>=') { lo = cv; lc = true; }
    else if (ph.op === '>') { lo = cv; lc = false; }
    else { lo = cv; hi = cv; lc = true; hc = true; }
  } else if (rightS === '' && leftS !== '') {
    var st = opTail(leftS);
    if (!st) { return { err: '条件写法有误：' + cond }; }
    cv = constOf(st.rest);
    if (cv !== cv) { return { err: '条件端点有误：' + cond }; }
    if (st.op === '<=') { lo = cv; lc = true; }
    else if (st.op === '<') { lo = cv; lc = false; }
    else if (st.op === '>=') { hi = cv; hc = true; }
    else if (st.op === '>') { hi = cv; hc = false; }
    else { lo = cv; hi = cv; lc = true; hc = true; }
  } else if (leftS !== '' && rightS !== '') {
    var st2 = opTail(leftS);
    var ph2 = opHead(rightS);
    if (!st2 || !ph2) { return { err: '条件写法有误：' + cond }; }
    if (!(st2.op === '<' || st2.op === '<=') || !(ph2.op === '<' || ph2.op === '<=')) {
      return { err: '双向条件写法有误：' + cond };
    }
    var lv = constOf(st2.rest);
    var hv = constOf(ph2.rest);
    if (lv !== lv || hv !== hv) { return { err: '条件端点有误：' + cond }; }
    lo = lv; lc = (st2.op === '<=');
    hi = hv; hc = (ph2.op === '<=');
  } else {
    return { err: '条件写法有误：' + cond };
  }
  if (lo === -Infinity) { lc = false; }
  if (hi === Infinity) { hc = false; }
  if (lo > hi) { return { err: '条件范围为空：' + cond }; }
  if (lo === hi && !(lc && hc)) { return { err: '条件范围为空：' + cond }; }
  if (lo === hi && (lo === Infinity || lo === -Infinity)) { return { err: '条件范围无效：' + cond }; }
  return { ints: [{ lo: lo, hi: hi, lc: lc, hc: hc }] };
}

function condTextOf(ints) {
  if (!ints || ints.length === 0) { return '无解'; }
  var s = '';
  var i;
  for (i = 0; i < ints.length; i++) {
    var iv = ints[i];
    var one;
    if (iv.lo === -Infinity && iv.hi === Infinity) { one = 'x∈R'; }
    else if (iv.lo === -Infinity) { one = 'x' + (iv.hc ? '≤' : '<') + fmtB(iv.hi); }
    else if (iv.hi === Infinity) { one = 'x' + (iv.lc ? '≥' : '>') + fmtB(iv.lo); }
    else if (iv.lo === iv.hi) { one = 'x=' + fmtB(iv.lo); }
    else { one = fmtB(iv.lo) + (iv.lc ? '≤' : '<') + 'x' + (iv.hc ? '≤' : '<') + fmtB(iv.hi); }
    s = s + (i > 0 ? ' 或 ' : '') + one;
  }
  return s;
}

function parsePieceText(s) {
  var t = normalizeExpr(s);
  if (t.length > 0 && t.charAt(0) === '{' && t.charAt(t.length - 1) === '}') {
    t = t.substring(1, t.length - 1);
  }
  var raw = t.split(';');
  var brs = [];
  var k, i;
  for (k = 0; k < raw.length; k++) {
    var seg = strTrim(raw[k]);
    if (seg === '') { continue; }
    var cond = '';
    var ex = '';
    if (seg.charAt(seg.length - 1) === ')') {
      var depth = 0;
      var j = seg.length - 1;
      var pos = -1;
      for (; j >= 0; j--) {
        var ch = seg.charAt(j);
        if (ch === ')') { depth++; }
        else if (ch === '(') { depth--; if (depth === 0) { pos = j; break; } }
      }
      if (pos > 0) {
        var inner = seg.substring(pos + 1, seg.length - 1);
        if ((inner.indexOf('x') >= 0 || inner.indexOf('X') >= 0) &&
            (inner.indexOf('<') >= 0 || inner.indexOf('>') >= 0 || inner.indexOf('=') >= 0 || inner.indexOf('∈') >= 0)) {
          cond = inner;
          ex = strTrim(seg.substring(0, pos));
        }
      }
    }
    if (cond === '') {
      var ci = -1;
      for (i = 0; i < seg.length; i++) { if (seg.charAt(i) === ',') { ci = i; } }
      if (ci > 0) {
        var right = strTrim(seg.substring(ci + 1));
        if ((right.indexOf('x') >= 0 || right.indexOf('X') >= 0) &&
            (right.indexOf('<') >= 0 || right.indexOf('>') >= 0 || right.indexOf('=') >= 0 || right.indexOf('∈') >= 0)) {
          cond = right;
          ex = strTrim(seg.substring(0, ci));
        }
      }
    }
    if (cond === '' || ex === '') {
      return { ast: null, err: '第' + (brs.length + 1) + '段缺少条件，应写成 表达式(条件)，如 x^2(x≥0); -x(x<0)' };
    }
    var pi = parseCondText(cond);
    if (pi.err) { return { ast: null, err: '第' + (brs.length + 1) + '段' + pi.err }; }
    var pe = parseExprText(ex);
    if (!pe.ast) { return { ast: null, err: '第' + (brs.length + 1) + '段解析式有误：' + pe.err }; }
    brs.push({ e: pe.ast, ints: pi.ints });
  }
  if (brs.length === 0) { return { ast: null, err: '分段函数为空' }; }
  return { ast: { t: 'piece', br: brs }, err: '' };
}

function parseFuncText(s) {
  var t = normalizeExpr(s);
  if (t === '') { return { ast: null, err: '解析式为空' }; }
  if (t.indexOf(';') >= 0 || t.charAt(0) === '{' || t.indexOf('<') >= 0 || t.indexOf('>') >= 0 || t.indexOf('=') >= 0 || t.indexOf('∈') >= 0) {
    return parsePieceText(t);
  }
  return parseExprText(t);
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

function evalAst(node, x, env) {
  if (!node) { return NaN; }
  if (node.t === 'num') { return node.v; }
  if (node.t === 'x') { return x; }
  if (node.t === 'tv') { return NaN; }
  if (node.t === 'par') {
    if (env && env[node.name] !== undefined) { return env[node.name]; }
    return NaN;
  }
  if (node.t === 'neg') { return -evalAst(node.a, x, env); }
  if (node.t === 'abs') {
    var av = evalAst(node.a, x, env);
    if (av !== av) { return NaN; }
    return Math.abs(av);
  }
  if (node.t === 'sqrt') {
    var a = evalAst(node.a, x, env);
    if (a < 0) { return NaN; }
    return Math.sqrt(a);
  }
  if (node.t === 'piece') {
    var brs = node.br;
    var i, j;
    for (i = 0; i < brs.length; i++) {
      var br = brs[i];
      var hit = false;
      for (j = 0; j < br.ints.length; j++) {
        var iv = br.ints[j];
        if ((x > iv.lo || (x === iv.lo && iv.lc)) && (x < iv.hi || (x === iv.hi && iv.hc))) { hit = true; break; }
      }
      if (hit) { return evalAst(br.e, x, env); }
    }
    return NaN;
  }
  var l = evalAst(node.l, x, env);
  var r = evalAst(node.r, x, env);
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

function isSymmetric(ints) {
  var i = 0;
  var j = 0;
  for (i = 0; i < ints.length; i++) {
    var a = ints[i];
    var found = false;
    for (j = 0; j < ints.length; j++) {
      var b = ints[j];
      if (b.lo === -a.hi && b.hi === -a.lo && b.lc === a.hc && b.hc === a.lc) {
        found = true;
        break;
      }
    }
    if (!found) { return false; }
  }
  return true;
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

function inOpenIv(iv, x) {
  if (!iv) { return true; }
  if (x <= iv.lo) { return false; }
  if (x >= iv.hi) { return false; }
  return true;
}

function mapT(t, lo, hi) {
  var fLo = (lo !== -Infinity);
  var fHi = (hi !== Infinity);
  if (fLo && fHi) { return lo + (hi - lo) * t; }
  if (fLo) { return lo + t / (1 - t); }
  if (fHi) { return hi - (1 - t) / t; }
  return t / (1 - t) - (1 - t) / t;
}

function pickTwo(ast, iv) {
  var nice = [1, 2, 0.5, 3, 4, 0.25, 1.5, 0.1, 0.75, 5, 10, 0.2, 0.05, 0.01, -1, -2, -0.5, -3, -4, -0.25, -1.5, -0.1, -5, -10];
  var got = [];
  var i;
  for (i = 0; i < nice.length && got.length < 2; i++) {
    var x = nice[i];
    if (inOpenIv(iv, x) && isDef(ast, x)) { got.push(x); }
  }
  if (got.length >= 2) {
    got.sort(function(a, b) { return a - b; });
    return [got[0], got[1]];
  }
  var lo = iv ? iv.lo : -Infinity;
  var hi = iv ? iv.hi : Infinity;
  var pts = [];
  var xx;
  for (i = 1; i <= 40; i++) {
    xx = mapT(i / 41, lo, hi);
    if (isDef(ast, xx)) { pts.push(xx); }
  }
  if (pts.length >= 2) {
    return [pts[Math.floor(pts.length / 3)], pts[Math.floor(pts.length * 2 / 3)]];
  }
  return null;
}

function pickOne(ast, domInts) {
  var nice = [1, 2, 0.5, 0.25, 1.5, 0.1, 3, 4, -1, -2, -0.5, -0.25, -1.5, -0.1, -3, 5, 10, 0.01, 0.05];
  var i, k, x, it;
  for (i = 0; i < nice.length; i++) {
    if (inAnyInterval(domInts, nice[i]) && isDef(ast, nice[i])) { return nice[i]; }
  }
  for (i = 0; i < domInts.length; i++) {
    it = domInts[i];
    for (k = 1; k <= 40; k++) {
      x = mapT(k / 41, it.lo, it.hi);
      if (isDef(ast, x)) { return x; }
    }
  }
  return NaN;
}

function findAsymWitness(ast, domInts) {
  var cands = [1, 2, 0.5, 3, 4, 0.25, 1.5, 0.1, 5, 10, -1, -2, -0.5, -3, -4, -0.25, -1.5, -0.1, -5, -10];
  var i, k, x, it;
  for (i = 0; i < cands.length; i++) {
    x = cands[i];
    if (inAnyInterval(domInts, x) && isDef(ast, x) && !inAnyInterval(domInts, -x)) { return x; }
  }
  for (i = 0; i < domInts.length; i++) {
    it = domInts[i];
    for (k = 1; k <= 40; k++) {
      x = mapT(k / 41, it.lo, it.hi);
      if (isDef(ast, x) && !inAnyInterval(domInts, -x)) { return x; }
    }
  }
  return NaN;
}

function monoCheck(ast, lo, hi) {
  var xs = [];
  var fs = [];
  var bad = 0;
  var i;
  var N = 41;
  var x, t;
  for (i = 1; i < N; i++) {
    t = i / N;
    x = mapT(t, lo, hi);
    if (!isDef(ast, x)) { bad++; continue; }
    xs.push(x);
    fs.push(evalAst(ast, x));
  }
  var m = xs.length;
  var res = { status: 'none', dir: 0, bad: bad, xs: xs, fs: fs, pos: 0, neg: 0, zero: 0 };
  if (m === 0) { return res; }
  var pos = 0;
  var neg = 0;
  var zero = 0;
  var dir = 0;
  var conflict = false;
  var d, sc, j, dd;
  for (i = 1; i < m; i++) {
    d = fs[i] - fs[i - 1];
    sc = Math.abs(fs[i]) + Math.abs(fs[i - 1]) + 1;
    if (Math.abs(d) <= 1e-9 * sc) {
      zero++;
    } else if (d > 0) {
      pos++;
      if (dir === -1) { conflict = true; }
      dir = 1;
    } else {
      neg++;
      if (dir === 1) { conflict = true; }
      dir = -1;
    }
  }
  if (!conflict && dir !== 0) {
    for (i = 0; i < m; i++) {
      j = (i * 7 + 13) % m;
      if (j > i) {
        dd = fs[j] - fs[i];
        sc = Math.abs(fs[j]) + Math.abs(fs[i]) + 1;
        if (Math.abs(dd) > 1e-9 * sc) {
          if (dd > 0 && dir < 0) { conflict = true; }
          if (dd < 0 && dir > 0) { conflict = true; }
        }
      }
    }
  }
  res.pos = pos;
  res.neg = neg;
  res.zero = zero;
  if (bad > 0) { res.status = 'gap'; }
  else if (conflict) { res.status = 'mixed'; }
  else if (dir === 0) { res.status = 'flat'; }
  else { res.status = 'ok'; res.dir = dir; }
  return res;
}

function parityCheck(ast, domInts) {
  var sym = isSymmetric(domInts);
  var res = { sym: sym, kind: 'neither', sampleX: NaN, fx: NaN, fmx: NaN, tried: 0 };
  if (!sym) { return res; }
  var cands = [1, 2, 3, 0.5, 0.25, 1.5, 0.75, 4, 10, 0.1, -1, -2, -0.5, -0.25, -1.5, -3, -4, -10, -0.1];
  var xs = [];
  var i, k, x, xx, it;
  for (i = 0; i < cands.length; i++) {
    x = cands[i];
    if (isDef(ast, x) && isDef(ast, -x)) { xs.push(x); }
  }
  for (i = 0; i < domInts.length; i++) {
    it = domInts[i];
    for (k = 1; k <= 10; k++) {
      xx = mapT(k / 11, it.lo, it.hi);
      if (xx !== 0 && isDef(ast, xx) && isDef(ast, -xx)) { xs.push(xx); }
    }
  }
  if (xs.length === 0) { res.kind = 'unknown'; return res; }
  var evenOk = true;
  var oddOk = true;
  var f1, f2, tol;
  for (i = 0; i < xs.length; i++) {
    f1 = evalAst(ast, xs[i]);
    f2 = evalAst(ast, -xs[i]);
    tol = 1e-9 * (Math.abs(f1) + Math.abs(f2)) + 1e-12;
    if (Math.abs(f2 - f1) > tol) { evenOk = false; }
    if (Math.abs(f2 + f1) > tol) { oddOk = false; }
  }
  res.tried = xs.length;
  res.sampleX = xs[0];
  res.fx = evalAst(ast, xs[0]);
  res.fmx = evalAst(ast, -xs[0]);
  if (evenOk) { res.kind = 'even'; }
  else if (oddOk) { res.kind = 'odd'; }
  else { res.kind = 'neither'; }
  return res;
}

function precOf(n) {
  if (!n) { return 0; }
  if (n.t === 'op') {
    if (n.op === '+' || n.op === '-') { return 1; }
    if (n.op === '*' || n.op === '/') { return 2; }
    if (n.op === '^') { return 4; }
  }
  if (n.t === 'neg') { return 3; }
  if (n.t === 'sqrt' || n.t === 'abs') { return 5; }
  if (n.t === 'piece') { return 0; }
  return 6;
}

function astStr(n, neg) {
  if (!n) { return ''; }
  if (n.t === 'num') { return numStr(n.v); }
  if (n.t === 'x') { return neg ? '(−x)' : 'x'; }
  if (n.t === 'tv') { return 't'; }
  if (n.t === 'par') { return n.name; }
  if (n.t === 'neg') {
    return '−' + astSub(n.a, 3, neg);
  }
  if (n.t === 'abs') {
    return '|' + astStr(n.a, false) + '|';
  }
  if (n.t === 'sqrt') {
    return '√' + astSub(n.a, 5, neg);
  }
  if (n.t === 'piece') {
    var ps = '';
    var q;
    for (q = 0; q < n.br.length; q++) {
      if (q > 0) { ps += '；'; }
      ps += astStr(n.br[q].e, false) + '(' + condTextOf(n.br[q].ints) + ')';
    }
    return ps;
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

function parityText(pc) {
  if (pc.kind === 'even') { return '偶函数'; }
  if (pc.kind === 'odd') { return '奇函数'; }
  if (!pc.sym) { return '非奇非偶（定义域不对称）'; }
  return '非奇非偶';
}

export default {
  data: {
    expr: '',
    dom: '',
    par: '',
    rawShow: '',
    matched: false,
    unmatched: true,
    errMsg: '',
    fnName: '',
    fnType: '',
    metaLines: []
  },
  onInit: function() {
    var p = readParams();
    var expr = (p && p.expr !== undefined && p.expr !== null) ? ('' + p.expr) : (this.expr || '');
    var domP = (p && p.dom !== undefined && p.dom !== null) ? ('' + p.dom) : undefined;
    var parText = (p && p.par !== undefined && p.par !== null) ? ('' + p.par) : (this.par || '');
    this.expr = expr;
    this.par = parText;
    this.rawShow = (expr === '') ? '（空）' : shorten(expr, 26);
    this.matched = false;
    this.unmatched = true;
    this.fnName = '';
    this.fnType = '';
    this.metaLines = [];
    var info = splitExprDomain(expr, domP);
    this.dom = (domP === undefined) ? info.domText : domP;
    var parsed = parseFuncText(info.expr);
    if (!parsed.ast) {
      this.errMsg = parsed.err;
      return;
    }
    var origAst = parsed.ast;
    var pinfo = applyParams(origAst, parText);
    parsed.ast = pinfo.ast;
    var natInts = computeDomain(parsed.ast);
    if (natInts.length === 0) {
      this.errMsg = '在实数范围内找不到有定义的点';
      return;
    }
    this.matched = true;
    this.unmatched = false;
    var exprTxt = astStr(origAst, false);
    this.fnName = 'f(x) = ' + shorten(exprTxt, 15);
    var natText = domainText(natInts);
    this.fnType = '自然定义域 ' + shorten(natText, 24);
    var domInts = natInts;
    var domText = natText;
    var hasUser = false;
    var badDom = false;
    if (!info.domErr && info.domText && info.domInts) {
      if (isSubsetInts(info.domInts, natInts)) {
        domInts = info.domInts;
        domText = info.domText;
        hasUser = true;
      } else {
        badDom = true;
      }
    }
    var pc = parityCheck(parsed.ast, domInts);
    var pText = parityText(pc);
    var extra = [];
    if (astHas(parsed.ast, 'piece')) { extra.push('分段' + parsed.ast.br.length + '段'); }
    else if (astHas(parsed.ast, 'abs')) { extra.push('含绝对值'); }
    if (pinfo.names.length > 0) {
      var pn = [];
      var j;
      for (j = 0; j < pinfo.names.length; j++) {
        var nm = pinfo.names[j];
        pn.push(nm + '=' + numStr(pinfo.env[nm]));
      }
      if (pinfo.defs.length > 0) { pn.push('默认'); }
      extra.push('参数' + pn.join(','));
    }
    var exTxt = shorten(extra.join(' '), 12);
    var lines = [];
    if (info.domErr) {
      lines.push('⚠ ' + shorten(info.domErr, 20));
      lines.push('奇偶性 ' + pText);
    } else if (hasUser) {
      lines.push('按输入定义域 ' + shorten(domText, 15) + '（已生效）');
      lines.push('奇偶性 ' + pText + (exTxt ? ' · ' + exTxt : ''));
    } else if (badDom) {
      lines.push('⚠ 输入定义域含无意义点，按自然算');
      lines.push('奇偶性 ' + pText + (exTxt ? ' · ' + exTxt : ''));
    } else {
      lines.push('奇偶性 ' + pText + (exTxt ? ' · ' + exTxt : ''));
      var sx = pickOne(parsed.ast, domInts);
      if (sx === sx) {
        lines.push('示例 f(' + numStr(sx) + ') = ' + numStr(evalAst(parsed.ast, sx)));
      }
    }
    this.metaLines = lines;
  },
  onMono: function() {
    router.replace({ uri: 'pages/fill/fill', params: { expr: this.expr, dom: this.dom, par: this.par, kind: 'mono' } });
  },
  onParity: function() {
    router.replace({ uri: 'pages/fill/fill', params: { expr: this.expr, dom: this.dom, par: this.par, kind: 'parity' } });
  },
  onZero: function() {
    router.replace({ uri: 'pages/zero/zero', params: { expr: this.expr, dom: this.dom, par: this.par } });
  },
  onExt: function() {
    router.replace({ uri: 'pages/fill/fill', params: { expr: this.expr, dom: this.dom, par: this.par, kind: 'ext' } });
  },
  onBack: function() {
    router.replace({ uri: 'pages/index/index', params: { mode: 'calc', expr: this.expr, dom: this.dom, par: this.par } });
  },
  onHome: function() {
    router.replace({ uri: 'pages/home/home' });
  }
};
