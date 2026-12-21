// ===== 求定义域：列条件 → 取交集 → 结论 =====
function nodeHasX(n) {
  if (!n) { return false; }
  if (n.t === 'x') { return true; }
  if (n.t === 'num' || n.t === 'par' || n.t === 'tv') { return false; }
  if (n.t === 'neg' || n.t === 'sqrt' || n.t === 'abs') { return nodeHasX(n.a); }
  if (n.t === 'piece') {
    var i;
    for (i = 0; i < n.br.length; i++) { if (nodeHasX(n.br[i].e)) { return true; } }
    return false;
  }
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
  if (n.t === 'num' || n.t === 'x' || n.t === 'par' || n.t === 'tv') { return; }
  if (n.t === 'neg') {
    condCollect(n.a, out);
    return;
  }
  if (n.t === 'abs') {
    condCollect(n.a, out);
    return;
  }
  if (n.t === 'piece') {
    var q;
    for (q = 0; q < n.br.length; q++) {
      condAdd(out, '第' + (q + 1) + '段 x 满足 ' + condTextOf(n.br[q].ints));
      condCollect(n.br[q].e, out);
    }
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
    par: '',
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
    var parText = (p && p.par !== undefined && p.par !== null) ? ('' + p.par) : (this.par || '');
    this.expr = expr;
    this.par = parText;
    this.pageTitle = '求定义域 · 逐步求解';
    var A = [], B = [], C = [];
    var info = splitExprDomain(expr);
    var parsed = parseFuncText(info.expr);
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
    parsed.ast = applyParams(parsed.ast, parText).ast;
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
    router.replace({ uri: 'pages/index/index', params: { mode: 'dom', expr: this.expr, par: this.par } });
  },
  onHome: function() {
    router.replace({ uri: 'pages/home/home' });
  }
};
