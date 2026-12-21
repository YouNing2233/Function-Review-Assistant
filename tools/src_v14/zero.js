// ===== 零点求解：有理结构精确求根，根式结构零点存在定理 + 二分法 =====
function ratRep(r) {
  var q, p;
  for (q = 1; q <= 12; q++) {
    p = Math.round(r * q);
    if (Math.abs(r - p / q) < 1e-6 * (Math.abs(r) + 1)) {
      var g = gcdI(p, q);
      var p2 = Math.round(p / g);
      var q2 = Math.round(q / g);
      return { p: p2, q: q2, r: p2 / q2 };
    }
  }
  return null;
}
function facTerm(p, q) {
  if (p === 0) { return q === 1 ? 'x' : (q + 'x'); }
  var ax = (q === 1) ? 'x' : (q + 'x');
  if (p > 0) { return '(' + ax + '−' + p + ')'; }
  return '(' + ax + '+' + (-p) + ')';
}
function factorPoly(P, roots) {
  var poly = P.slice();
  var lead = P[P.length - 1];
  var extra = 1;
  var terms = [];
  var counts = [];
  var i, k, j;
  for (i = 0; i < roots.length; i++) {
    var rp = ratRep(roots[i]);
    if (!rp) { continue; }
    var cnt = 0;
    for (k = 0; k < 12; k++) {
      if (poly.length <= 1) { break; }
      if (Math.abs(pEval(poly, rp.r)) > 1e-6 * (pAbs(poly, rp.r) + 1)) { break; }
      var n = poly.length - 1;
      var qq = [];
      for (j = 0; j < n; j++) { qq.push(0); }
      qq[n - 1] = poly[n];
      for (j = n - 1; j >= 1; j--) { qq[j - 1] = poly[j] + rp.r * qq[j]; }
      poly = pZap(qq);
      extra = extra * rp.q;
      cnt++;
    }
    if (cnt > 0) {
      terms.push(facTerm(rp.p, rp.q));
      counts.push(cnt);
    }
  }
  if (terms.length === 0) { return ''; }
  var coef = lead / extra;
  var s = '';
  if (Math.abs(coef - 1) > 1e-6) {
    var cv = Math.round(coef * 1000) / 1000;
    if (Math.abs(cv - Math.round(cv)) < 1e-6) { cv = Math.round(cv); }
    s = nStr(cv);
  }
  var xt = [], xc = [], ot = [], oc = [];
  for (i = 0; i < terms.length; i++) {
    if (terms[i] === 'x') {
      xt.push(terms[i]);
      xc.push(counts[i]);
    } else {
      ot.push(terms[i]);
      oc.push(counts[i]);
    }
  }
  terms = xt.concat(ot);
  counts = xc.concat(oc);
  for (i = 0; i < terms.length; i++) {
    var tm = terms[i];
    var ct = counts[i];
    if (ct === 1) {
      s = s + tm;
    } else if (tm === 'x') {
      s = s + 'x' + supChar(ct);
    } else if (tm.charAt(0) === '(') {
      s = s + tm + supChar(ct);
    } else {
      s = s + '(' + tm + ')' + supChar(ct);
    }
  }
  if (poly.length > 1) {
    var remLead = poly[poly.length - 1];
    if (Math.abs(remLead) > 1e-9) {
      var rm = pScale(poly, 1 / remLead);
      var rm2 = [];
      for (i = 0; i < rm.length; i++) {
        var v = rm[i];
        if (Math.abs(v - Math.round(v)) < 1e-5) { v = Math.round(v); }
        rm2.push(v);
      }
      s = s + pWrap(rm2, '', false);
    }
  }
  return s;
}
function sqFactor(D) {
  var Di = Math.round(D);
  if (Math.abs(D - Di) > 1e-6 * (Math.abs(D) + 1)) { return null; }
  var k = 1;
  var i;
  for (i = Math.floor(Math.sqrt(Di)); i >= 2; i--) {
    if (Di % (i * i) === 0) {
      k = i;
      break;
    }
  }
  return { k: k, d: Di / (k * k), Di: Di };
}
function surdPair(a, b, D) {
  var sf = sqFactor(D);
  if (!sf || sf.d === 1) { return ''; }
  var ai = Math.round(a);
  var bi = Math.round(b);
  if (Math.abs(a - ai) > 1e-7 || Math.abs(b - bi) > 1e-7) { return ''; }
  if (ai < 0) {
    ai = -ai;
    bi = -bi;
  }
  var nB = -bi;
  var kk = sf.k;
  var den = 2 * ai;
  var g = gcdI(gcdI(nB, kk), den);
  nB = nB / g;
  kk = kk / g;
  den = den / g;
  var sq = (kk === 1 ? '' : kk) + '√' + sf.d;
  if (nB === 0) {
    return (den === 1) ? ('±' + sq) : ('±' + sq + '/' + den);
  }
  var body = ((nB < 0 ? '−' : '') + Math.abs(nB)) + '±' + sq;
  return (den === 1) ? body : ('(' + body + ')/' + den);
}
function dWrap(v) {
  var s = nStr(v);
  return (v < 0) ? ('(' + s + ')') : s;
}
function deltaStr(a, b, c, D) {
  return 'b²−4ac = ' + dWrap(b) + '²−4·' + dWrap(a) + '·' + dWrap(c) + ' = ' + nStr(D);
}
function rootsTxt(rs, maxN) {
  var arr = [];
  var i;
  for (i = 0; i < rs.length && i < maxN; i++) { arr.push(fmtV(rs[i])); }
  var s = listJoin(arr, '，');
  if (rs.length > maxN) { s = s + '…'; }
  return s;
}
function filterRoots(roots, Q, isFrac, domInts) {
  var keep = [];
  var drop = [];
  var i;
  for (i = 0; i < roots.length; i++) {
    var r = roots[i];
    if (isFrac && Math.abs(pEval(Q, r)) <= 1e-6 * (pAbs(Q, r) + 1)) {
      drop.push({ x: r, why: '时分母为 0' });
    } else if (!inAnyInterval(domInts, r)) {
      drop.push({ x: r, why: '不在给定定义域内' });
    } else {
      keep.push(r);
    }
  }
  return { keep: keep, drop: drop };
}
function dropLine(drop) {
  var s = '';
  var i;
  for (i = 0; i < drop.length; i++) {
    s = s + (i > 0 ? '；' : '') + 'x=' + fmtV(drop[i].x) + ' ' + drop[i].why + '，舍去';
  }
  return s;
}
function refineMinAbs(ast, u, v) {
  var i, m1, m2, a1, a2;
  for (i = 0; i < 60; i++) {
    m1 = u + (v - u) / 3;
    m2 = v - (v - u) / 3;
    a1 = Math.abs(evalAst(ast, m1));
    a2 = Math.abs(evalAst(ast, m2));
    if (a1 !== a1 || a2 !== a2) { return NaN; }
    if (a1 < a2) { v = m2; } else { u = m1; }
  }
  return (u + v) / 2;
}
function collectBreaks(n, out) {
  if (!n) { return; }
  if (n.t === 'piece') {
    var i, j;
    for (i = 0; i < n.br.length; i++) {
      for (j = 0; j < n.br[i].ints.length; j++) {
        var iv = n.br[i].ints[j];
        if (iv.lo !== -Infinity) { out.push(iv.lo); }
        if (iv.hi !== Infinity) { out.push(iv.hi); }
      }
      collectBreaks(n.br[i].e, out);
    }
    return;
  }
  if (n.t === 'neg' || n.t === 'sqrt' || n.t === 'abs') {
    collectBreaks(n.a, out);
    return;
  }
  if (n.t === 'op') {
    collectBreaks(n.l, out);
    collectBreaks(n.r, out);
  }
}
function numericZeros(ast, domInts) {
  var roots = [];
  var wits = [];
  var i, k, p;
  function pushR(r) {
    if (r !== r || r === Infinity || r === -Infinity) { return; }
    var s = snapRoot(r);
    var fs = evalAst(ast, s);
    var use = (isDef(ast, s) && fs === fs && Math.abs(fs) < 1e-6) ? s : r;
    if (!isDef(ast, use)) { return; }
    if (!inAnyInterval(domInts, use)) { return; }
    var j;
    for (j = 0; j < roots.length; j++) {
      if (Math.abs(roots[j] - use) < 1e-6 * (Math.abs(use) + 1)) { return; }
    }
    roots.push(use);
  }
  for (i = 0; i < domInts.length; i++) {
    var it = domInts[i];
    var lo = it.lo;
    var hi = it.hi;
    if (lo !== -Infinity && it.lc && isDef(ast, lo) && Math.abs(evalAst(ast, lo)) < 1e-9) { pushR(lo); }
    if (hi !== Infinity && hi !== lo && it.hc && isDef(ast, hi) && Math.abs(evalAst(ast, hi)) < 1e-9) { pushR(hi); }
    var grid = [];
    var N = 100;
    for (k = 1; k <= N; k++) { grid.push(mapT(k / (N + 1), lo, hi)); }
    var bps = [];
    collectBreaks(ast, bps);
    for (k = 0; k < bps.length; k++) {
      var bp = bps[k];
      if (bp >= lo && bp <= hi && bp !== lo && bp !== hi) { grid.push(bp); }
    }
    if (lo !== -Infinity) {
      for (p = 1; p <= 8; p++) {
        var d1 = Math.pow(10, -p) * (1 + Math.abs(lo));
        if (hi === Infinity || lo + d1 < hi) { grid.push(lo + d1); }
      }
    } else {
      for (p = 1; p <= 8; p++) { grid.push(-Math.pow(10, p)); }
    }
    if (hi !== Infinity) {
      for (p = 1; p <= 8; p++) {
        var d2 = Math.pow(10, -p) * (1 + Math.abs(hi));
        if (lo === -Infinity || hi - d2 > lo) { grid.push(hi - d2); }
      }
    } else {
      for (p = 1; p <= 8; p++) { grid.push(Math.pow(10, p)); }
    }
    grid.sort(function(a, b) { return a - b; });
    var xs = [];
    var fs = [];
    for (k = 0; k < grid.length; k++) {
      var x = grid[k];
      if (xs.length > 0 && Math.abs(x - xs[xs.length - 1]) < 1e-12) { continue; }
      if (!isDef(ast, x)) { continue; }
      var v = evalAst(ast, x);
      if (v === Infinity || v === -Infinity || v !== v) { continue; }
      xs.push(x);
      fs.push(v);
    }
    for (k = 0; k < xs.length; k++) {
      if (Math.abs(fs[k]) < 1e-11) { pushR(xs[k]); }
    }
    for (k = 1; k < xs.length; k++) {
      var f0 = fs[k - 1];
      var f1 = fs[k];
      if (f0 * f1 < 0) {
        var a = xs[k - 1];
        var b = xs[k];
        var fa = f0;
        var m, fm, t;
        for (t = 0; t < 70; t++) {
          m = (a + b) / 2;
          if (m === a || m === b) { break; }
          fm = evalAst(ast, m);
          if (fm !== fm || fm === Infinity || fm === -Infinity) { break; }
          if (fa * fm <= 0) { b = m; } else { a = m; fa = fm; }
        }
        var rr = (a + b) / 2;
        if (isDef(ast, rr) && Math.abs(evalAst(ast, rr)) < 1e-5 * (Math.abs(f0) + Math.abs(f1) + 1)) {
          pushR(rr);
          wits.push({ x1: xs[k - 1], x2: xs[k], f1: f0, f2: f1 });
        }
      }
    }
    for (k = 1; k + 1 < xs.length; k++) {
      var a0 = Math.abs(fs[k - 1]);
      var a1 = Math.abs(fs[k]);
      var a2 = Math.abs(fs[k + 1]);
      if (a1 <= a0 && a1 <= a2) {
        if (a1 < 1e-10) {
          pushR(xs[k]);
        } else {
          var rm = refineMinAbs(ast, xs[k - 1], xs[k + 1]);
          if (rm === rm && isDef(ast, rm) && Math.abs(evalAst(ast, rm)) < 1e-8) { pushR(rm); }
        }
      }
    }
  }
  roots.sort(function(a, b) { return a - b; });
  return { roots: roots, wits: wits };
}
function addCheckAndEnd(pg, A, B, C, roots, ansOverride, Q, isFrac, domInts, Qstr, domShort) {
  var fr = filterRoots(roots, Q, isFrac, domInts);
  var k = A.length + 1;
  if (fr.keep.length === 0) {
    if (fr.drop.length > 0) {
      A.push(k + ' 检验 ' + dropLine(fr.drop));
      B.push('零点必须使 f(x) 有意义');
      C.push(true);
      A.push((k + 1) + ' 结论 在定义域内无零点');
      B.push('方程的解均被舍去');
      C.push(true);
      pg.v1 = '无零点';
      pg.v2 = 'f(x)=0 的解不在定义域内';
    } else {
      A.push(k + ' 结论 在定义域内无零点');
      B.push('方程 f(x)=0 无实数解');
      C.push(true);
      pg.v1 = '无零点';
      pg.v2 = '方程 f(x)=0 无实数解';
    }
    return;
  }
  if (fr.drop.length > 0) {
    A.push(k + ' 检验 ' + dropLine(fr.drop));
    B.push('保留使 f(x) 有意义的根');
    C.push(true);
  } else {
    A.push(k + ' 检验 各根均使 f(x) 有意义');
    B.push(isFrac ? ('分母 ' + shorten(Qstr, 14) + ' ≠ 0 ✓') : '各根均在定义域内 ✓');
    C.push(true);
  }
  k = A.length + 1;
  var ans = (fr.drop.length === 0 && ansOverride !== '') ? ansOverride : ('x = ' + rootsTxt(fr.keep, 4));
  A.push(k + ' 结论 函数的零点为 ' + shorten(ans, 24));
  B.push('即方程 f(x)=0 在定义域内的实数根');
  C.push(true);
  pg.v1 = '零点 ' + shorten(ans, 20);
  pg.v2 = '定义域 ' + domShort + ' 内，共 ' + fr.keep.length + ' 个零点';
}
export default {
  data: {
    expr: '',
    dom: '',
    par: '',
    pageTitle: '零点 · 求解过程',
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
    this.expr = expr;
    this.par = parText;
    this.pageTitle = '零点 · 求解过程';
    var A = [], B = [], C = [];
    var info = splitExprDomain(expr, domP);
    this.dom = (domP === undefined) ? info.domText : domP;
    var parsed = parseFuncText(info.expr);
    if (!parsed.ast) {
      this.yourInput = '你输入：' + shorten(expr === '' ? '（空）' : expr, 22);
      A.push('1 检查输入 解析式有误：' + parsed.err);
      B.push('');
      C.push(false);
      this.v1 = '无法求零点';
      this.v2 = '返回检查解析式后再试';
      setSteps(this, A, B, C);
      return;
    }
    parsed.ast = applyParams(parsed.ast, parText).ast;
    var ast = parsed.ast;
    var exprTxt = astStr(ast, false);
    var natInts = computeDomain(ast);
    var domInts = natInts;
    var domText = domainText(natInts);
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
    var domShort = shorten(domText, 16);
    this.yourInput = 'f(x) = ' + shorten(exprTxt, 18) + '　求零点';
    if (natInts.length === 0) {
      A.push('1 看定义域 解析式对任何实数都无意义');
      B.push('定义域为空集，无零点可言');
      C.push(true);
      this.v1 = '无零点';
      this.v2 = '定义域为空集 ∅';
      setSteps(this, A, B, C);
      return;
    }
    var rr = toRat(ast);
    if (rr) {
      var P = pZap(rr.p);
      var Q = pZap(rr.q);
      var isFrac = (Q.length > 1);
      var Qstr = pStr(Q, '', false);
      var Pstr = pStr(P, '', false);
      if (pIsZero(P)) {
        if (isFrac) {
          A.push('1 看解析式 分子恒为 0，分式化简后为 0');
          B.push('定义域 ' + domShort);
          C.push(true);
        } else {
          A.push('1 看解析式 f(x) 恒等于 0');
          B.push('对定义域内任意 x 都有 f(x)=0');
          C.push(true);
        }
        A.push('2 结论 定义域内每个 x 都是零点');
        B.push('零点集就是定义域 ' + domShort);
        C.push(true);
        this.v1 = '恒为零函数';
        this.v2 = '定义域内任意 x 都是零点';
      } else if (P.length === 1) {
        A.push('1 令 f(x)=0 方程化为 ' + nStr(P[0]) + ' = 0');
        B.push('常数不为 0，等式不成立');
        C.push(true);
        A.push('2 结论 方程无解，函数无零点');
        B.push('f(x) 在定义域内恒不为 0');
        C.push(true);
        this.v1 = '无零点';
        this.v2 = 'f(x)=0 无实数解';
      } else if (P.length === 2) {
        var r0 = snapRoot(-P[0] / P[1]);
        var rTxt = fmtV(r0);
        if (isFrac) {
          A.push('1 令 f(x)=0 分式为零 ⇔ 分子为 0');
          B.push(Pstr + ' = 0，且 ' + shorten(Qstr, 14) + ' ≠ 0');
          C.push(true);
        } else {
          A.push('1 令 f(x)=0 得方程 ' + Pstr + ' = 0');
          B.push('一次方程，移项求解');
          C.push(true);
        }
        A.push('2 求解 由 ' + Pstr + ' = 0 得 x = ' + rTxt);
        B.push('系数化为 1');
        C.push(true);
        addCheckAndEnd(this, A, B, C, [r0], '', Q, isFrac, domInts, Qstr, domShort);
      } else if (P.length === 3) {
        var a = P[2], b = P[1], c = P[0];
        var D = b * b - 4 * a * c;
        var sc = Math.abs(a) + Math.abs(b) + Math.abs(c) + 1;
        A.push('1 令 f(x)=0 ' + (isFrac ? '分式为零 ⇔ 分子为 0' : ('得方程 ' + Pstr + ' = 0')));
        B.push(isFrac ? ('分子 ' + shorten(Pstr, 16) + ' = 0，且分母 ≠ 0') : '一元二次方程，用求根公式');
        C.push(true);
        if (D < -1e-9 * sc * sc) {
          A.push('2 算判别式 Δ ' + deltaStr(a, b, c, D));
          B.push('Δ < 0，方程无实数解');
          C.push(true);
          A.push('3 结论 函数无零点');
          B.push('f(x) 的图象与 x 轴无交点');
          C.push(true);
          this.v1 = '无零点';
          this.v2 = 'Δ < 0，方程无实数解';
        } else if (D <= 1e-9 * sc * sc) {
          var rq = snapRoot(-b / (2 * a));
          var fac0 = factorPoly(P, [rq]);
          A.push('2 算判别式 Δ ' + deltaStr(a, b, c, D));
          B.push('Δ = 0，方程有两个相等实根');
          C.push(true);
          A.push('3 求解 ' + (fac0 !== '' ? ('因式分解 ' + fac0 + ' = 0') : ('x = −b/(2a) = ' + fmtV(rq))));
          B.push('得 x = ' + fmtV(rq));
          C.push(true);
          addCheckAndEnd(this, A, B, C, [rq], 'x = ' + fmtV(rq), Q, isFrac, domInts, Qstr, domShort);
        } else {
          var sf = sqFactor(D);
          var pairTxt = surdPair(a, b, D);
          var sd = Math.sqrt(D);
          var r1 = snapRoot((-b - sd) / (2 * a));
          var r2 = snapRoot((-b + sd) / (2 * a));
          if (r1 > r2) {
            var tmp = r1;
            r1 = r2;
            r2 = tmp;
          }
          var roots = dedupeSorted([r1, r2], 1e-7);
          A.push('2 算判别式 Δ ' + deltaStr(a, b, c, D));
          B.push('Δ > 0，方程有两个不等实根');
          C.push(true);
          var facTxt = (sf && sf.d === 1) ? factorPoly(P, roots) : '';
          var rsTxt = rootsTxt(roots, 3);
          if (pairTxt !== '') {
            A.push('3 求根公式 x = (−b±√Δ)/(2a) = ' + pairTxt);
            B.push('化简 √' + nStr(sf.Di) + ' 后得此式');
          } else if (facTxt !== '') {
            A.push('3 因式分解 ' + facTxt + ' = 0');
            B.push('解得 x = ' + rsTxt);
          } else {
            A.push('3 求解 由求根公式得 x = ' + rsTxt);
            B.push('Δ 为完全平方数，两根为有理数');
          }
          C.push(true);
          var ansOv = (pairTxt !== '') ? ('x = ' + pairTxt) : '';
          addCheckAndEnd(this, A, B, C, roots, ansOv, Q, isFrac, domInts, Qstr, domShort);
        }
      } else {
        A.push('1 令 f(x)=0 ' + (isFrac ? '分式为零 ⇔ 分子为 0' : ('得方程 ' + shorten(Pstr, 20) + ' = 0')));
        B.push(isFrac ? ('分子 ' + shorten(Pstr, 18) + ' = 0，且分母 ≠ 0') : '高次方程：先试有理根，再数值逼近');
        C.push(true);
        var pr = polyRoots(P, 0);
        var i;
        for (i = 0; i < pr.length; i++) { pr[i] = snapRoot(pr[i]); }
        pr = dedupeSorted(pr, 1e-7);
        var facTxt2 = factorPoly(P, pr);
        if (facTxt2.length > 34) { facTxt2 = ''; }
        if (pr.length === 0) {
          A.push('2 求解 方程无实数根');
          B.push('求根与数值扫描均未发现实根');
        } else if (facTxt2 !== '') {
          A.push('2 因式分解 ' + facTxt2 + ' = 0');
          B.push('试有理根后用因式除法降次');
        } else {
          A.push('2 求解 试有理根后用数值法求实根');
          B.push('在根的存在区间内二分逼近');
        }
        C.push(true);
        A.push('3 得实根 x = ' + rootsTxt(pr, 4));
        B.push(pr.length === 0 ? '方程无实数解' : ('共 ' + pr.length + ' 个实根'));
        C.push(true);
        addCheckAndEnd(this, A, B, C, pr, '', Q, isFrac, domInts, Qstr, domShort);
      }
    } else {
      var nz = numericZeros(ast, domInts);
      A.push('1 令 f(x)=0 在定义域 ' + domShort + ' 内解方程');
      B.push('解析式含根式/绝对值/分段：零点存在定理 + 二分法');
      C.push(true);
      if (nz.roots.length === 0) {
        A.push('2 试值 在定义域内按序取点计算 f(x)');
        B.push('未见变号区间，也未见 f(x)=0 的点');
        C.push(true);
        A.push('3 结论 在定义域内无零点（数值判定）');
        B.push('可再用零点存在定理验证');
        C.push(true);
        this.v1 = '无零点';
        this.v2 = '定义域 ' + domShort + ' 内未发现实根';
      } else {
        var k2 = 2;
        if (nz.wits.length > 0) {
          var w0 = nz.wits[0];
          A.push('2 定号 f(' + fmtV(w0.x1) + ')=' + fmtV(w0.f1) + '，f(' + fmtV(w0.x2) + ')=' + fmtV(w0.f2));
          B.push('异号 ⇒ 在 (' + fmtV(w0.x1) + ', ' + fmtV(w0.x2) + ') 内有零点');
          C.push(true);
        } else {
          A.push('2 试值 扫描发现使 f(x) 接近 0 的点');
          B.push('在该点附近缩小范围逼近零点');
          C.push(true);
        }
        k2 = A.length + 1;
        var rFirst = nz.roots[0];
        var isClean = (fracStr(rFirst) !== '') && (Math.abs(evalAst(ast, rFirst)) < 1e-7);
        var appr = isClean ? 'x = ' : 'x ≈ ';
        A.push(k2 + ' 二分法 不断取中点缩小区间，得 ' + appr + rootsTxt(nz.roots, 3));
        B.push('f(' + fmtV(rFirst) + ') = ' + fmtV(evalAst(ast, rFirst)));
        C.push(true);
        A.push((k2 + 1) + ' 结论 函数的零点为 ' + appr + rootsTxt(nz.roots, 3));
        B.push('数值解，误差 < 10⁻⁶');
        C.push(true);
        this.v1 = '零点 ' + appr + shorten(rootsTxt(nz.roots, 2), 16);
        this.v2 = '零点存在定理 + 二分法（数值解）';
      }
    }
    setSteps(this, A, B, C);
  },
  onBack: function() {
    router.replace({ uri: 'pages/result/result', params: { expr: this.expr, dom: this.dom, par: this.par } });
  }
};
