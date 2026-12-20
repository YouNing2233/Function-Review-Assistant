// ===== 零点 / 最值共用的数值与多项式工具 =====
function gcdI(a, b) {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  while (b) {
    var t = a % b;
    a = b;
    b = t;
  }
  return a || 1;
}
function fracStr(r) {
  if (Math.abs(r) < 1e-10) { return '0'; }
  var q, p;
  for (q = 1; q <= 12; q++) {
    p = Math.round(r * q);
    if (Math.abs(r - p / q) < 1e-6 * (Math.abs(r) + 1)) {
      if (q === 1) { return ('' + p).split('-').join('−'); }
      if (p < 0) { return '−' + (-p) + '/' + q; }
      return p + '/' + q;
    }
  }
  return '';
}
function fmtV(v) {
  if (Math.abs(v) < 1e-10) { return '0'; }
  var f = fracStr(v);
  if (f !== '') { return f; }
  var r = Math.round(v * 10000) / 10000;
  if (Math.abs(r) < 0.00005) { return '0'; }
  return ('' + r).split('-').join('−');
}
function listJoin(arr, sep) {
  var s = '';
  var i;
  for (i = 0; i < arr.length; i++) {
    s = s + (i > 0 ? sep : '') + arr[i];
  }
  return s;
}
function snapRoot(r) {
  if (r !== r || r === Infinity || r === -Infinity) { return r; }
  var s = snapNum(r);
  if (Math.abs(s - r) < 1e-5 * (Math.abs(r) + 1)) { return s; }
  return r;
}
function polyDeriv(p) {
  var d = [];
  var i;
  if (!p || p.length <= 1) { return [0]; }
  for (i = 1; i < p.length; i++) { d.push(i * p[i]); }
  return pZap(d);
}
function pAbs(p, x) {
  var v = 0;
  var i;
  var ax = Math.abs(x);
  for (i = p.length - 1; i >= 0; i--) {
    v = v * ax + Math.abs(p[i]);
  }
  return v;
}
function bisectPoly(p, u, v) {
  var fu = pEval(p, u);
  var i, m, fm;
  for (i = 0; i < 80; i++) {
    m = (u + v) / 2;
    if (m === u || m === v) { break; }
    fm = pEval(p, m);
    if (fm === 0) { return m; }
    if (fu * fm < 0) {
      v = m;
    } else {
      u = m;
      fu = fm;
    }
  }
  return (u + v) / 2;
}
function dedupeSorted(arr, tol) {
  arr.sort(function(a, b) { return a - b; });
  var out = [];
  var i;
  for (i = 0; i < arr.length; i++) {
    if (out.length === 0 || Math.abs(arr[i] - out[out.length - 1]) > tol * (Math.abs(arr[i]) + 1)) {
      out.push(arr[i]);
    }
  }
  return out;
}
function polyRoots(p, depth) {
  p = pZap(p);
  var n = p.length - 1;
  var out = [];
  var i;
  if (n <= 0) { return out; }
  if (n === 1) {
    out.push(-p[0] / p[1]);
    return out;
  }
  if (n === 2) {
    var a = p[2], b = p[1], c = p[0];
    var D = b * b - 4 * a * c;
    var sc = Math.abs(a) + Math.abs(b) + Math.abs(c) + 1;
    if (D < -1e-9 * sc * sc) { return out; }
    if (D <= 1e-9 * sc * sc) {
      out.push(-b / (2 * a));
      return out;
    }
    var sd = Math.sqrt(D);
    out.push((-b - sd) / (2 * a));
    out.push((-b + sd) / (2 * a));
    return out;
  }
  if (depth > 24) { return out; }
  var crit = dedupeSorted(polyRoots(polyDeriv(p), depth + 1), 1e-9);
  var B = 1;
  for (i = 0; i < n; i++) {
    var q = Math.abs(p[i] / p[n]);
    if (q > B) { B = q; }
  }
  B = B + 1;
  var pts = [-B];
  for (i = 0; i < crit.length; i++) { pts.push(crit[i]); }
  pts.push(B);
  for (i = 0; i < pts.length; i++) {
    var x = pts[i];
    if (Math.abs(pEval(p, x)) <= 1e-8 * (pAbs(p, x) + 1)) {
      out.push(x);
    }
  }
  for (i = 0; i + 1 < pts.length; i++) {
    var u = pts[i];
    var v = pts[i + 1];
    var fu = pEval(p, u);
    var fv = pEval(p, v);
    if (Math.abs(fu) <= 1e-8 * (pAbs(p, u) + 1)) { continue; }
    if (Math.abs(fv) <= 1e-8 * (pAbs(p, v) + 1)) { continue; }
    if (fu * fv > 0) { continue; }
    out.push(bisectPoly(p, u, v));
  }
  return dedupeSorted(out, 1e-7);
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
