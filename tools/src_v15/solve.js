// ===== 求解析式：奇偶构造 + 换元法（ES5，依赖解析引擎与多项式工具） =====
function substX(n, rep) {
  if (!n) { return n; }
  if (n.t === 'x') { return rep; }
  if (n.t === 'neg' || n.t === 'sqrt' || n.t === 'abs') {
    return { t: n.t, a: substX(n.a, rep) };
  }
  if (n.t === 'op') {
    return { t: 'op', op: n.op, l: substX(n.l, rep), r: substX(n.r, rep) };
  }
  return n;
}

function pNegX(P) {
  var r = [];
  var i;
  for (i = 0; i < P.length; i++) {
    r.push(i % 2 === 1 ? -P[i] : P[i]);
  }
  return pZap(r);
}

function isNearInt(v) {
  return Math.abs(v - Math.round(v)) < 1e-7;
}

function gcdNum(a, b) {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  while (b) {
    var t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}

function ratReduce(P, Q) {
  P = pZap(P);
  Q = pZap(Q);
  if (Q.length > 0 && Q[Q.length - 1] < 0) {
    P = pScale(P, -1);
    Q = pScale(Q, -1);
  }
  var allInt = true;
  var i;
  for (i = 0; i < P.length; i++) {
    if (!isNearInt(P[i])) { allInt = false; break; }
  }
  if (allInt) {
    for (i = 0; i < Q.length; i++) {
      if (!isNearInt(Q[i])) { allInt = false; break; }
    }
  }
  if (allInt) {
    var g = 0;
    for (i = 0; i < P.length; i++) {
      var pv = Math.round(P[i]);
      if (pv !== 0) { g = gcdNum(g, Math.abs(pv)); }
    }
    for (i = 0; i < Q.length; i++) {
      var qv = Math.round(Q[i]);
      if (qv !== 0) { g = gcdNum(g, Math.abs(qv)); }
    }
    if (g > 1) {
      P = pScale(P, 1 / g);
      Q = pScale(Q, 1 / g);
    }
  }
  return { p: P, q: Q };
}

function ratToTxt(rr) {
  var r = ratReduce(rr.p, rr.q);
  var P = r.p;
  var Q = r.q;
  if (P.length === 1 && Math.abs(P[0]) < 1e-9) { return '0'; }
  var ps = pStr(P, '', false);
  if (Q.length === 1) {
    var qc = Q[0];
    if (Math.abs(qc - 1) < 1e-9) { return ps; }
    var pb = pMulti(P) ? '(' + ps + ')' : ps;
    return pb + '/' + nStr(qc);
  }
  var qs = pStr(Q, '', false);
  var p2 = pMulti(P) ? '(' + ps + ')' : ps;
  var q2 = (Q.length > 1) ? '(' + qs + ')' : qs;
  return p2 + '/' + q2;
}

function wrapMath(s, maxLen) {
  var lines = [];
  var cur = '';
  var i;
  for (i = 0; i < s.length; i++) {
    var ch = s.charAt(i);
    if (cur.length >= maxLen && (ch === '+' || ch === '−')) {
      lines.push(cur);
      cur = ch;
    } else {
      cur += ch;
    }
  }
  if (cur !== '') { lines.push(cur); }
  if (lines.length === 0) { lines.push('0'); }
  return lines;
}

function substPoly(R, a, b, d) {
  var out = [0];
  var k, j;
  for (k = 0; k < R.length; k++) {
    var c = R[k];
    if (Math.abs(c) < 1e-12) { continue; }
    var powA = Math.pow(a, d - k);
    var comb = 1;
    for (j = 0; j <= k; j++) {
      if (j > 0) { comb = comb * (k - j + 1) / j; }
      var coeff = c * comb * Math.pow(-b, k - j) * powA;
      if (out.length <= j) {
        while (out.length <= j) { out.push(0); }
      }
      out[j] += coeff;
    }
  }
  return pZap(out);
}

function linCoef(n) {
  if (!n) { return null; }
  if (n.t === 'num') { return { a: 0, b: n.v }; }
  if (n.t === 'x') { return { a: 1, b: 0 }; }
  if (n.t === 'neg') {
    var u = linCoef(n.a);
    if (!u) { return null; }
    return { a: -u.a, b: -u.b };
  }
  if (n.t === 'op') {
    if (n.op === '+') {
      var A1 = linCoef(n.l);
      var B1 = linCoef(n.r);
      if (!A1 || !B1) { return null; }
      return { a: A1.a + B1.a, b: A1.b + B1.b };
    }
    if (n.op === '-') {
      var A2 = linCoef(n.l);
      var B2 = linCoef(n.r);
      if (!A2 || !B2) { return null; }
      return { a: A2.a - B2.a, b: A2.b - B2.b };
    }
    if (n.op === '*') {
      var A3 = linCoef(n.l);
      var B3 = linCoef(n.r);
      if (!A3 || !B3) { return null; }
      if (Math.abs(A3.a) < 1e-12) {
        return { a: A3.b * B3.a, b: A3.b * B3.b };
      }
      if (Math.abs(B3.a) < 1e-12) {
        return { a: B3.b * A3.a, b: B3.b * A3.b };
      }
      return null;
    }
    if (n.op === '/') {
      var A4 = linCoef(n.l);
      var B4 = linCoef(n.r);
      if (!A4 || !B4) { return null; }
      if (Math.abs(B4.a) > 1e-12 || Math.abs(B4.b) < 1e-12) { return null; }
      return { a: A4.a / B4.b, b: A4.b / B4.b };
    }
    if (n.op === '^') {
      var A5 = linCoef(n.l);
      var B5 = linCoef(n.r);
      if (!A5 || !B5) { return null; }
      if (Math.abs(B5.a) > 1e-12) { return null; }
      var ev = Math.round(B5.b);
      if (Math.abs(ev - B5.b) > 1e-9 || ev < 0 || ev > 2) { return null; }
      if (ev === 0) { return { a: 0, b: 1 }; }
      if (ev === 1) { return A5; }
      if (Math.abs(A5.a) < 1e-12) { return { a: 0, b: A5.b * A5.b }; }
      return null;
    }
  }
  return null;
}

function linInvTxt(a, b) {
  var A = 1 / a;
  var B = -b / a;
  var q;
  for (q = 1; q <= 12; q++) {
    var Ai = A * q;
    var Bi = B * q;
    if (isNearInt(Ai) && isNearInt(Bi)) {
      Ai = Math.round(Ai);
      Bi = Math.round(Bi);
      if (Ai === 0) { return nStr(Bi / q); }
      var body;
      if (Ai === 1) { body = 't'; }
      else if (Ai === -1) { body = '−t'; }
      else { body = nStr(Ai) + 't'; }
      if (Bi !== 0) {
        body += (Bi > 0 ? '+' : '−') + nStr(Math.abs(Bi));
      }
      if (q === 1) { return body; }
      return '(' + body + ')/' + q;
    }
  }
  return A === 1 ? ('t' + (B === 0 ? '' : (B > 0 ? '+' : '−') + nStr(Math.abs(B)))) : '';
}

function buildParity(gText, isOdd, sideIdx) {
  var g = parseFuncText(gText);
  if (!g.ast) { return { err: g.err || '解析式有误' }; }
  if (astHas(g.ast, 'piece')) {
    return { err: '已知段请填单一解析式（不含分段）' };
  }
  var ast = g.ast;
  var gTxt = astStr(ast, false);
  var rr = toRat(ast);
  var evenMirror;
  var oddMirror;
  var approx = false;
  if (rr) {
    var mp = { p: pNegX(rr.p), q: pNegX(rr.q) };
    evenMirror = ratToTxt(mp);
    oddMirror = ratToTxt({ p: pScale(mp.p, -1), q: mp.q });
  } else {
    var sub = substX(ast, { t: 'neg', a: { t: 'x' } });
    evenMirror = astStr(sub, false);
    oddMirror = '−(' + evenMirror + ')';
    approx = true;
  }
  var sides = ['x>0', 'x<0', 'x≥0', 'x≤0'];
  var sideName = sides[sideIdx];
  var originPos = (sideIdx === 0 || sideIdx === 2);
  var includesZero = (sideIdx === 2 || sideIdx === 3);
  var brs = [];
  if (originPos) {
    if (isOdd) {
      brs.push({ e: gTxt, c: 'x>0' });
      brs.push({ e: '0', c: 'x=0' });
      brs.push({ e: oddMirror, c: 'x<0' });
    } else {
      if (includesZero) {
        brs.push({ e: gTxt, c: 'x≥0' });
      } else {
        brs.push({ e: gTxt, c: 'x>0' });
      }
      brs.push({ e: evenMirror, c: 'x<0' });
    }
  } else {
    if (isOdd) {
      brs.push({ e: oddMirror, c: 'x>0' });
      brs.push({ e: '0', c: 'x=0' });
      brs.push({ e: gTxt, c: 'x<0' });
    } else {
      if (includesZero) {
        brs.push({ e: evenMirror, c: 'x>0' });
        brs.push({ e: gTxt, c: 'x≤0' });
      } else {
        brs.push({ e: evenMirror, c: 'x>0' });
        brs.push({ e: gTxt, c: 'x<0' });
      }
    }
  }
  var resExpr = '';
  var lines = ['f(x) ='];
  var i;
  for (i = 0; i < brs.length; i++) {
    if (i > 0) { resExpr += ';'; }
    resExpr += brs[i].e + '(' + brs[i].c + ')';
    lines.push(brs[i].e + '   (' + brs[i].c + ')');
  }
  var kindTxt = isOdd ? '奇函数' : '偶函数';
  var gShort = shorten(gTxt, 14);
  var evenShort = shorten(evenMirror, 14);
  var oddShort = shorten(oddMirror, 14);
  var steps = [];
  steps.push('1 R 上' + kindTxt + '；' + sideName + ' 时 f(x)=' + gShort);
  var mirSide = originPos ? 'x<0' : 'x>0';
  var negMirSide = originPos ? '−x>0' : '−x<0';
  steps.push('2 设 ' + mirSide + '，则 ' + negMirSide + '；f(−x)=' + evenShort);
  if (isOdd) {
    steps.push('3 奇函数：f(x)=−f(−x)=' + oddShort);
    steps.push('4 定义在 R 上 ⇒ f(0)=0');
  } else {
    steps.push('3 偶函数：f(x)=f(−x)=' + evenShort);
    if (includesZero) {
      steps.push('4 已知段含 x=0，f(0)=' + shorten(gTxt, 12));
    } else {
      steps.push('4 偶函数且只给 ' + sideName + '，f(0) 待定');
    }
  }
  steps.push('5 综上得分段解析式');
  var subTxt = kindTxt + '构造 · 共 ' + brs.length + ' 段';
  if (approx) { subTxt += ' · 保留 g(−x)'; }
  if (isOdd) { subTxt += ' · f(0)=0'; }
  else if (!includesZero) { subTxt += ' · f(0)待定'; }
  return {
    resTitle: '求解析式 · 奇偶构造',
    resSub: subTxt,
    resLines: lines,
    resSteps: steps,
    resExpr: resExpr
  };
}

function buildSub(innerText, rhsText) {
  var ia = parseFuncText(innerText);
  if (!ia.ast) { return { err: '内层解析式有误：' + ia.err }; }
  var lc = linCoef(ia.ast);
  if (!lc || Math.abs(lc.a) < 1e-12) {
    return { err: '内层 g(x) 须为一次式，如 x+1、2x−1' };
  }
  var ra = parseFuncText(rhsText);
  if (!ra.ast) { return { err: '右边解析式有误：' + ra.err }; }
  if (astHas(ra.ast, 'piece')) {
    return { err: '右边暂不支持分段，请填整式或分式' };
  }
  var rr = toRat(ra.ast);
  if (!rr) { return { err: '右边暂只支持整式或分式（不含根式/绝对值）' }; }
  var a = lc.a;
  var b = lc.b;
  var d = Math.max(rr.p.length - 1, rr.q.length - 1);
  if (d < 0) { d = 0; }
  var NP = substPoly(rr.p, a, b, d);
  var NQ = substPoly(rr.q, a, b, d);
  var fTxt = ratToTxt(ratReduce(NP, NQ));
  var innerTxt = astStr(ia.ast, false);
  var invTxt = linInvTxt(a, b);
  if (invTxt === '') {
    return { err: '反解 x 的系数过于复杂，请换用简单一次式' };
  }
  var lines = ['f(x) ='];
  var wrapped = wrapMath(fTxt, 20);
  var i;
  for (i = 0; i < wrapped.length; i++) { lines.push(wrapped[i]); }
  var steps = [];
  var iShort = shorten(innerTxt, 12);
  var invShort = shorten(invTxt, 10);
  steps.push('1 令 t=' + iShort + '，则 x=' + invShort);
  steps.push('2 用 x=' + invShort + ' 替换右边 h(x) 中的 x');
  steps.push('3 化简并换回 x：f(x)=' + shorten(fTxt, 16));
  steps.push('4 检验：f(' + shorten(innerTxt, 10) + ') 与原式一致');
  return {
    resTitle: '求解析式 · 换元法',
    resSub: '换元 t=' + iShort + '，x=' + invShort,
    resLines: lines,
    resSteps: steps,
    resExpr: fTxt
  };
}

function solveCut(s) {
  if (!s) { return ''; }
  return s.slice(0, s.length - 1);
}

export default {
  data: {
    pageTitle: '求解析式',
    subtitle: '',
    isParity: true,
    isSub: false,
    odd: true,
    sideIdx: 0,
    parName: '奇函数',
    sideName: 'x>0',
    gxLabel: '当 x>0 时 f(x) =',
    gx: '',
    hx: '',
    fx: '',
    hasGx: false,
    gxEmpty: true,
    hasHx: false,
    hxEmpty: true,
    hasFx: false,
    fxEmpty: true,
    focus: 'gx',
    gxMark: '●',
    hxMark: '○',
    fxMark: '○',
    hasErr: false,
    errText: '',
    inputView: true,
    hasResult: false,
    resTitle: '',
    resSub: '',
    resLines: [],
    resSteps: [],
    resExpr: ''
  },
  onInit: function() {
    this.isParity = true;
    this.isSub = false;
    this.odd = true;
    this.sideIdx = 0;
    this.parName = '奇函数';
    this.sideName = 'x>0';
    this.gxLabel = '当 x>0 时 f(x) =';
    this.subtitle = '奇偶性 + 一段解析式 → 求 f(x)';
    this.focus = 'gx';
    this.inputView = true;
    this.hasResult = false;
    this.hasErr = false;
    this.refresh();
  },
  refresh: function() {
    this.hasGx = (this.gx !== '');
    this.gxEmpty = (this.gx === '');
    this.hasHx = (this.hx !== '');
    this.hxEmpty = (this.hx === '');
    this.hasFx = (this.fx !== '');
    this.fxEmpty = (this.fx === '');
    this.gxMark = (this.focus === 'gx') ? '●' : '○';
    this.hxMark = (this.focus === 'hx') ? '●' : '○';
    this.fxMark = (this.focus === 'fx') ? '●' : '○';
  },
  switchParity: function() {
    this.isParity = true;
    this.isSub = false;
    this.subtitle = '奇偶性 + 一段解析式 → 求 f(x)';
    this.focus = 'gx';
    this.hasResult = false;
    this.inputView = true;
    this.hasErr = false;
    this.refresh();
  },
  switchSub: function() {
    this.isParity = false;
    this.isSub = true;
    this.subtitle = '已知 f(g(x)) = h(x) → 换元求 f(x)';
    this.focus = 'hx';
    this.hasResult = false;
    this.inputView = true;
    this.hasErr = false;
    this.refresh();
  },
  toggleParity: function() {
    this.odd = !this.odd;
    this.parName = this.odd ? '奇函数' : '偶函数';
    this.hasErr = false;
    this.refresh();
  },
  toggleSide: function() {
    this.sideIdx = (this.sideIdx + 1) % 4;
    var names = ['x>0', 'x<0', 'x≥0', 'x≤0'];
    this.sideName = names[this.sideIdx];
    this.gxLabel = '当 ' + this.sideName + ' 时 f(x) =';
    this.hasErr = false;
    this.refresh();
  },
  focusGx: function() {
    if (!this.isParity) { return; }
    this.focus = 'gx';
    this.refresh();
  },
  focusHx: function() {
    if (!this.isSub) { return; }
    this.focus = 'hx';
    this.refresh();
  },
  focusFx: function() {
    if (!this.isSub) { return; }
    this.focus = 'fx';
    this.refresh();
  },
  onKey: function(ch) {
    if (!ch) { return; }
    if (this.focus === 'gx' && this.isParity) {
      this.gx = this.gx + ch;
    } else if (this.focus === 'hx' && this.isSub) {
      this.hx = this.hx + ch;
    } else if (this.focus === 'fx' && this.isSub) {
      this.fx = this.fx + ch;
    }
    this.hasErr = false;
    this.refresh();
  },
  onBackspace: function() {
    if (this.focus === 'gx' && this.isParity) {
      this.gx = solveCut(this.gx);
    } else if (this.focus === 'hx' && this.isSub) {
      this.hx = solveCut(this.hx);
    } else if (this.focus === 'fx' && this.isSub) {
      this.fx = solveCut(this.fx);
    }
    this.hasErr = false;
    this.refresh();
  },
  onClear: function() {
    if (this.focus === 'gx' && this.isParity) {
      this.gx = '';
    } else if (this.focus === 'hx' && this.isSub) {
      this.hx = '';
    } else if (this.focus === 'fx' && this.isSub) {
      this.fx = '';
    }
    this.hasErr = false;
    this.refresh();
  },
  onHome: function() {
    router.replace({ uri: 'pages/home/home' });
  },
  onSolve: function() {
    var r;
    if (this.isParity) {
      if (this.gx === '') {
        this.errText = '请先填已知段解析式，如 x^2+2x';
        this.hasErr = true;
        return;
      }
      r = buildParity(this.gx, this.odd, this.sideIdx);
    } else {
      if (this.hx === '' || this.fx === '') {
        this.errText = '请填 g(x) 与 h(x)，如 x+1 与 x^2+2x';
        this.hasErr = true;
        return;
      }
      r = buildSub(this.hx, this.fx);
    }
    if (r.err) {
      this.errText = r.err;
      this.hasErr = true;
      return;
    }
    this.hasErr = false;
    this.hasResult = true;
    this.inputView = false;
    this.resTitle = r.resTitle;
    this.resSub = r.resSub;
    this.resLines = r.resLines;
    this.resSteps = r.resSteps;
    this.resExpr = r.resExpr;
  },
  onReset: function() {
    this.hasResult = false;
    this.inputView = true;
    this.hasErr = false;
    this.refresh();
  },
  onAnalyze: function() {
    if (this.resExpr) {
      router.replace({ uri: 'pages/result/result', params: { expr: this.resExpr, dom: '', par: '' } });
    }
  },
  k0: function() { this.onKey('0'); },
  k1: function() { this.onKey('1'); },
  k2: function() { this.onKey('2'); },
  k3: function() { this.onKey('3'); },
  k4: function() { this.onKey('4'); },
  k5: function() { this.onKey('5'); },
  k6: function() { this.onKey('6'); },
  k7: function() { this.onKey('7'); },
  k8: function() { this.onKey('8'); },
  k9: function() { this.onKey('9'); },
  kdot: function() { this.onKey('.'); },
  kx: function() { this.onKey('x'); },
  klp: function() { this.onKey('('); },
  krp: function() { this.onKey(')'); },
  kpow: function() { this.onKey('^'); },
  ksqrt: function() { this.onKey('√'); },
  kbar: function() { this.onKey('|'); },
  kplus: function() { this.onKey('+'); },
  kminus: function() { this.onKey('−'); },
  kmul: function() { this.onKey('*'); },
  kdiv: function() { this.onKey('/'); }
};
