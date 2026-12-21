// ===== 最值：候选点（闭端点 + 转折点）→ 比较 → 结论 =====
function goldenOpt(ast, u, v, wantMax) {
  var i, m1, m2, f1, f2;
  for (i = 0; i < 70; i++) {
    m1 = u + (v - u) / 3;
    m2 = v - (v - u) / 3;
    f1 = evalAst(ast, m1);
    f2 = evalAst(ast, m2);
    if (f1 !== f1 || f2 !== f2) { return NaN; }
    if (wantMax ? (f1 < f2) : (f1 > f2)) {
      u = m1;
    } else {
      v = m2;
    }
  }
  return (u + v) / 2;
}
function numericCrit(ast, a, b) {
  var xs = [];
  var fs = [];
  var N = 160;
  var k, x, v, i;
  for (k = 1; k < N; k++) {
    x = mapT(k / N, a, b);
    if (!isDef(ast, x)) { continue; }
    v = evalAst(ast, x);
    if (v === Infinity || v === -Infinity || v !== v) { continue; }
    xs.push(x);
    fs.push(v);
  }
  var out = [];
  for (i = 1; i + 1 < xs.length; i++) {
    var mn = (fs[i] <= fs[i - 1] && fs[i] <= fs[i + 1]);
    var mx = (fs[i] >= fs[i - 1] && fs[i] >= fs[i + 1]);
    if (!mn && !mx) { continue; }
    var r = goldenOpt(ast, xs[i - 1], xs[i + 1], mx);
    if (r === r && isDef(ast, r) && r > a && r < b) {
      var dup = false;
      for (k = 0; k < out.length; k++) {
        if (Math.abs(out[k] - r) <= 1e-5 * (Math.abs(r) + 1)) { dup = true; break; }
      }
      if (!dup) { out.push(r); }
    }
  }
  return out;
}
function critPoints(ast, a, b, rr) {
  var out = [];
  var i;
  if (rr) {
    var P = pZap(rr.p);
    var Q = pZap(rr.q);
    if (Math.max(P.length, Q.length) <= 20) {
      var Np = pZap(pSub(pMul(polyDeriv(P), Q), pMul(P, polyDeriv(Q))));
      if (!(Np.length === 1 && Math.abs(Np[0]) < 1e-9)) {
        var rs = polyRoots(Np, 0);
        for (i = 0; i < rs.length; i++) {
          var r = snapRoot(rs[i]);
          if (r > a && r < b && isDef(ast, r)) { out.push(r); }
        }
        return dedupeSorted(out, 1e-6);
      }
      return out;
    }
  }
  return numericCrit(ast, a, b);
}
function xsList(arr) {
  var s = '';
  var i;
  var n = arr.length;
  for (i = 0; i < n && i < 3; i++) {
    s = s + (i > 0 ? ' 或 ' : '') + fmtV(arr[i]);
  }
  if (n > 3) { s = s + ' 等'; }
  return s;
}
export default {
  data: {
    expr: '',
    dom: '',
    par: '',
    values: [],
    pageTitle: '最值 · 求解过程',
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
    var domP = (p && p.dom !== undefined && p.dom !== null) ? ('' + p.dom) : undefined;
    var parText = (p && p.par !== undefined && p.par !== null) ? ('' + p.par) : (this.par || '');
    var vals = (p && p.values) ? p.values : (this.values || []);
    this.expr = expr;
    this.par = parText;
    this.values = vals;
    this.pageTitle = '最值 · 求解过程';
    var A = [], B = [], C = [];
    var info = splitExprDomain(expr, domP);
    this.dom = (domP === undefined) ? info.domText : domP;
    var parsed = parseFuncText(info.expr);
    if (!parsed.ast) {
      this.yourInput = '你输入：' + shorten(expr === '' ? '（空）' : expr, 22);
      A.push('1 检查输入 解析式有误：' + parsed.err);
      B.push('');
      C.push(false);
      this.v1 = '无法求最值';
      this.v2 = '返回检查解析式后再试';
      setSteps(this, A, B, C);
      return;
    }
    parsed.ast = applyParams(parsed.ast, parText).ast;
    var ast = parsed.ast;
    var exprShort = shorten(astStr(ast, false), 16);
    var natInts = computeDomain(ast);
    if (natInts.length === 0) {
      this.yourInput = 'f(x) = ' + exprShort;
      A.push('1 看定义域 解析式对任何实数都无意义');
      B.push('定义域为空集，无最值可言');
      C.push(true);
      this.v1 = '无最值';
      this.v2 = '定义域为空集 ∅';
      setSteps(this, A, B, C);
      return;
    }
    var domInts = natInts;
    var domText = domainText(natInts);
    var hasUser = false;
    if (!info.domErr && info.domText && info.domInts && isSubsetInts(info.domInts, natInts)) {
      domInts = info.domInts;
      domText = info.domText;
      hasUser = true;
    }
    var domShort = shorten(domText, 16);
    var aS = (vals.length > 2 && typeof vals[2] === 'string') ? vals[2] : '';
    var bS = (vals.length > 3 && typeof vals[3] === 'string') ? vals[3] : '';
    var aN = (aS !== '') ? parseBound(aS) : NaN;
    var bN = (bS !== '') ? parseBound(bS) : NaN;
    var haveRaw = (aS !== '' && bS !== '');
    var intOk = haveRaw && (aN === aN) && (bN === bN) && (aN < bN);
    var bL = (vals.length > 4 && vals[4] === '[') ? '[' : '(';
    var bR = (vals.length > 5 && vals[5] === ']') ? ']' : ')';
    if (aN === -Infinity) { bL = '('; }
    if (bN === Infinity) { bR = ')'; }
    var ivRaw = bL + aS + ', ' + bS + bR;
    var ivTxt = bL + fmtB(aN) + ', ' + fmtB(bN) + bR;
    if (haveRaw && !intOk) {
      this.yourInput = 'f(x)=' + exprShort + '　' + ivRaw;
      A.push('1 定区间 区间端点需满足 a < b');
      B.push('当前 ' + ivRaw + ' 不构成区间');
      C.push(true);
      this.v1 = '区间无效，无法判定';
      this.v2 = '返回把左端点改小、右端点改大';
      setSteps(this, A, B, C);
      return;
    }
    if (!haveRaw) {
      this.yourInput = 'f(x)=' + exprShort + '　定义域 ' + domShort;
      A.push('1 定区间 还没有填区间');
      B.push('返回上页填左端点 a 与右端点 b');
      C.push(true);
      this.v1 = '区间未填，无法判定';
      this.v2 = '填好区间后点查看结果';
      setSteps(this, A, B, C);
      return;
    }
    if ((bL === '[' && !inAnyInterval(domInts, aN)) || (bR === ']' && !inAnyInterval(domInts, bN))) {
      this.yourInput = 'f(x)=' + exprShort + '　' + ivTxt;
      A.push('1 定区间 闭端点不在定义域内：' + ivTxt);
      B.push('f(x) 在该端点无意义，请改用开括号');
      C.push(true);
      this.v1 = '端点无定义，区间无效';
      this.v2 = '把无定义端的括号改回 ( 或 ) 再试';
      setSteps(this, A, B, C);
      return;
    }
    if (!ivInDomain(domInts, aN, bN)) {
      this.yourInput = 'f(x)=' + exprShort + '　' + ivTxt;
      A.push('1 定区间 区间 ' + ivTxt + ' 越出定义域');
      B.push('定义域 ' + domShort + '，区间内含无意义点');
      C.push(true);
      this.v1 = '区间无效：含定义域外的点';
      this.v2 = '把区间限制在同一段定义域内再试';
      setSteps(this, A, B, C);
      return;
    }
    this.yourInput = 'f(x)=' + exprShort + '　' + ivTxt;
    var lc = (bL === '[') && aN !== -Infinity;
    var hc = (bR === ']') && bN !== Infinity;
    var rr = toRat(ast);
    var turns = critPoints(ast, aN, bN, rr);
    var i;
    for (i = 0; i < turns.length; i++) { turns[i] = snapRoot(turns[i]); }
    turns = dedupeSorted(turns, 1e-6);
    var cands = [];
    if (lc) { cands.push({ x: aN, v: evalAst(ast, aN), tag: '端点' }); }
    for (i = 0; i < turns.length; i++) {
      if (turns[i] > aN && turns[i] < bN) {
        cands.push({ x: turns[i], v: evalAst(ast, turns[i]), tag: '转折点' });
      }
    }
    if (hc) { cands.push({ x: bN, v: evalAst(ast, bN), tag: '端点' }); }
    cands.sort(function(u, v) { return u.x - v.x; });
    var cs = [];
    for (i = 0; i < cands.length; i++) {
      if (cs.length === 0 || Math.abs(cands[i].x - cs[cs.length - 1].x) > 1e-6 * (Math.abs(cands[i].x) + 1)) {
        cs.push(cands[i]);
      }
    }
    cands = cs;
    var xsS = [];
    var fsS = [];
    var N = 200;
    var k, x, v;
    for (k = 1; k < N; k++) {
      x = mapT(k / N, aN, bN);
      if (!isDef(ast, x)) { continue; }
      v = evalAst(ast, x);
      if (v === Infinity || v === -Infinity || v !== v) { continue; }
      xsS.push(x);
      fsS.push(v);
    }
    var smax = -Infinity;
    var smin = Infinity;
    for (i = 0; i < fsS.length; i++) {
      if (fsS[i] > smax) { smax = fsS[i]; }
      if (fsS[i] < smin) { smin = fsS[i]; }
    }
    var constFlag = (fsS.length >= 5) && ((smax - smin) <= 1e-9 * (Math.abs(smax) + Math.abs(smin) + 1));
    var endNote = '最值只能在区间端点或转折点处取得';
    if (!constFlag && cands.length === 0) {
      A.push('1 定区间 I = ' + ivTxt + '，f(x) 处处有意义');
      B.push(endNote);
      C.push(true);
      A.push('2 找转折点 在 I 内没有转折点');
      B.push('f(x) 在 I 上单调（且不是常数）');
      C.push(true);
      A.push('3 看端点 区间端点不在 I 内（开或 ±∞）');
      B.push('端点处函数值取不到，没有候选最值');
      C.push(true);
      A.push('4 结论 在 ' + ivTxt + ' 上无最大值、无最小值');
      B.push('函数值可无限接近端点值但取不到');
      C.push(true);
      this.v1 = '无最大值，无最小值';
      this.v2 = '开区间/无穷端取不到，函数单调';
      setSteps(this, A, B, C);
      return;
    }
    var M = -Infinity;
    var m = Infinity;
    for (i = 0; i < cands.length; i++) {
      if (cands[i].v > M) { M = cands[i].v; }
      if (cands[i].v < m) { m = cands[i].v; }
    }
    var maxOk = (cands.length > 0);
    var minOk = (cands.length > 0);
    var constVal = 0;
    var whyMax = '';
    var whyMin = '';
    if (constFlag) {
      constVal = (fsS.length > 0) ? fsS[0] : (cands.length > 0 ? cands[0].v : evalAst(ast, mapT(0.5, aN, bN)));
      M = constVal;
      m = constVal;
      maxOk = true;
      minOk = true;
    } else {
      var tolS = 1e-7 * (Math.abs(M) + Math.abs(m) + 1);
      var exMaxS = false, exMaxE = false, exMinS = false, exMinE = false;
      var nf = fsS.length;
      for (i = 0; i < nf; i++) {
        if (fsS[i] > M + tolS) {
          maxOk = false;
          if (i < 12) { exMaxS = true; }
          if (i >= nf - 12) { exMaxE = true; }
        }
        if (fsS[i] < m - tolS) {
          minOk = false;
          if (i < 12) { exMinS = true; }
          if (i >= nf - 12) { exMinE = true; }
        }
      }
      if (!maxOk) {
        if (exMaxE && bN === Infinity) { whyMax = 'x→+∞ 时 f(x) 还能更大'; }
        else if (exMaxS && aN === -Infinity) { whyMax = 'x→−∞ 时 f(x) 还能更大'; }
        else if (exMaxE) { whyMax = '右端点取不到，f(x) 还能更大'; }
        else if (exMaxS) { whyMax = '左端点取不到，f(x) 还能更大'; }
        else { whyMax = '区间内还有更大的 f(x)'; }
      }
      if (!minOk) {
        if (exMinE && bN === Infinity) { whyMin = 'x→+∞ 时 f(x) 还能更小'; }
        else if (exMinS && aN === -Infinity) { whyMin = 'x→−∞ 时 f(x) 还能更小'; }
        else if (exMinE) { whyMin = '右端点取不到，f(x) 还能更小'; }
        else if (exMinS) { whyMin = '左端点取不到，f(x) 还能更小'; }
        else { whyMin = '区间内还有更小的 f(x)'; }
      }
    }
    var maxXs = [];
    var minXs = [];
    if (!constFlag) {
      var tolX = 1e-6 * (Math.abs(M) + Math.abs(m) + 1);
      for (i = 0; i < cands.length; i++) {
        if (Math.abs(cands[i].v - M) <= tolX) { maxXs.push(cands[i].x); }
        if (Math.abs(cands[i].v - m) <= tolX) { minXs.push(cands[i].x); }
      }
    }
    A.push('1 定区间 I = ' + ivTxt + '，f(x) 处处有意义');
    B.push(endNote);
    C.push(true);
    if (constFlag) {
      A.push('2 看函数 在 I 内各点函数值都相同');
      B.push('f(x) 是常数函数');
      C.push(true);
      A.push('3 结论 最大值 = 最小值 = ' + fmtV(constVal));
      B.push('对任意 x ∈ I 都取到该值');
      C.push(true);
      this.v1 = '最大值=最小值=' + fmtV(constVal);
      this.v2 = 'f(x) 在 I 上为常数';
      setSteps(this, A, B, C);
      return;
    }
    if (turns.length > 0) {
      var turnTxt = xsList(turns);
      A.push('2 找转折点 在 I 内有转折点 x = ' + turnTxt);
      B.push('f(x) 在该点两侧单调性改变');
    } else {
      A.push('2 找转折点 在 I 内没有转折点');
      B.push(hasUser ? 'f(x) 在 I 上单调' : 'f(x) 在 I 上单调');
    }
    C.push(true);
    var parts = [];
    var tags = [];
    for (i = 0; i < cands.length; i++) {
      parts.push('f(' + fmtV(cands[i].x) + ')=' + fmtV(cands[i].v));
      tags.push(cands[i].tag + ' x=' + fmtV(cands[i].x));
    }
    var pTxt = listJoin(parts, '，');
    if (pTxt.length > 34) { pTxt = parts.slice(0, 3).join('，') + ' 等'; }
    A.push('3 算候选值 ' + pTxt);
    B.push('候选点：' + shorten(listJoin(tags, '、'), 26));
    C.push(true);
    if (maxOk && minOk) {
      A.push('4 比较 最大 ' + fmtV(M) + '，最小 ' + fmtV(m));
      B.push('区间内各点的 f(x) 都介于两者之间');
      C.push(true);
      A.push('5 结论 最大值 ' + fmtV(M) + '（x=' + xsList(maxXs) + ' 时）');
      B.push('最小值 ' + fmtV(m) + '（x=' + xsList(minXs) + ' 时）');
      C.push(true);
      this.v1 = '最大值 ' + fmtV(M) + '，最小值 ' + fmtV(m);
      this.v2 = 'x=' + shorten(xsList(maxXs), 8) + ' 取最大，x=' + shorten(xsList(minXs), 8) + ' 取最小';
    } else if (maxOk) {
      A.push('4 比较 候选值中最大的是 ' + fmtV(M));
      B.push(whyMin);
      C.push(true);
      A.push('5 结论 最大值 ' + fmtV(M) + '（x=' + xsList(maxXs) + ' 时）');
      B.push('无最小值：' + whyMin);
      C.push(true);
      this.v1 = '最大值 ' + fmtV(M) + '，无最小值';
      this.v2 = 'x=' + shorten(xsList(maxXs), 8) + ' 时取最大；' + whyMin;
    } else if (minOk) {
      A.push('4 比较 候选值中最小的是 ' + fmtV(m));
      B.push(whyMax);
      C.push(true);
      A.push('5 结论 最小值 ' + fmtV(m) + '（x=' + xsList(minXs) + ' 时）');
      B.push('无最大值：' + whyMax);
      C.push(true);
      this.v1 = '无最大值，最小值 ' + fmtV(m);
      this.v2 = 'x=' + shorten(xsList(minXs), 8) + ' 时取最小；' + whyMax;
    } else {
      A.push('4 比较 候选值都不是最值');
      B.push(whyMax + '；' + whyMin);
      C.push(true);
      A.push('5 结论 在 ' + ivTxt + ' 上无最值');
      B.push('端点取不到，区间内没有超过候选值的点');
      C.push(true);
      this.v1 = '无最大值，无最小值';
      this.v2 = '开区间/无穷端取不到最值';
    }
    setSteps(this, A, B, C);
  },
  onBack: function() {
    router.replace({ uri: 'pages/fill/fill', params: { expr: this.expr, dom: this.dom, par: this.par, kind: 'ext', values: this.values } });
  }
};
