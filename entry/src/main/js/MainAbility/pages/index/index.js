import router from '@system.router';

export default {
  data: {
    mode: 'calc',
    isCalc: true,
    isDom: false,
    expr: '',
    dom: '',
    par: '',
    hasExpr: false,
    isEmpty: true,
    hasDom: false,
    domEmpty: true,
    hasPar: false,
    parEmpty: true,
    focus: 'expr',
    exprPre: '▸f(x)=',
    domLabel: '定义域',
    parLabel: '参数',
    focusText: '',
    kbMain: true,
    kbMore: false,
    pageTitle: '函数计算器',
    subtitle: '自己输入解析式 · 定义域单独填（空=R）',
    btnLabel: '识别函数',
    hintText: '如 |x-1|、1/√x、x^2(x≥0);-x(x<0)',
    domHint: '单独填，空=R，如 (0,1)∪(2,3)',
    parHint: '可空，如 a=2,b=-1'
  },
  onInit: function() {
    var m = '';
    var pe = '';
    var pd = '';
    var pp = '';
    if (typeof router.getParams === 'function') {
      try {
        var p = router.getParams();
        if (p) {
          if (p.mode === 'dom') { m = 'dom'; }
          if (p.expr !== undefined && p.expr !== null) { pe = '' + p.expr; }
          if (p.dom !== undefined && p.dom !== null) { pd = '' + p.dom; }
          if (p.par !== undefined && p.par !== null) { pp = '' + p.par; }
        }
      } catch (e) {
        m = '';
      }
    }
    if (m !== 'dom' && this.mode === 'dom') { m = 'dom'; }
    if (m !== 'dom') { m = 'calc'; }
    this.mode = m;
    this.expr = pe;
    this.dom = pd;
    this.par = pp;
    this.focus = 'expr';
    this.kbMain = true;
    this.kbMore = false;
    this.isCalc = (m !== 'dom');
    this.isDom = !this.isCalc;
    if (this.isCalc) {
      this.pageTitle = '函数计算器';
      this.subtitle = '自己输入解析式 · 定义域单独填（空=R）';
      this.btnLabel = '识别函数';
      this.hintText = '如 |x-1|、1/√x、x^2(x≥0);-x(x<0)';
    } else {
      this.pageTitle = '求定义域';
      this.subtitle = '输入解析式，逐步求自然定义域';
      this.btnLabel = '求定义域';
      this.hintText = '如 1/√x 或 √(x+1) 或 (x+1)/(x-1)';
    }
    this.refresh();
  },
  refresh: function() {
    this.hasExpr = (this.expr !== '');
    this.isEmpty = (this.expr === '');
    this.hasDom = (this.dom !== '');
    this.domEmpty = (this.dom === '');
    this.hasPar = (this.par !== '');
    this.parEmpty = (this.par === '');
    var f = this.focus;
    this.exprPre = (f === 'expr') ? '▸f(x)=' : 'f(x)=';
    this.domLabel = (f === 'dom') ? '▸定义域' : '定义域';
    this.parLabel = (f === 'par') ? '▸参数' : '参数';
    if (f === 'dom' && this.isCalc) {
      this.focusText = '正在输入：定义域（留空表示 R）';
    } else if (f === 'par') {
      this.focusText = '正在输入：参数（如 a=2,b=-1）';
    } else {
      this.focusText = '正在输入：f(x) 解析式';
    }
  },
  focusExpr: function() {
    this.focus = 'expr';
    this.refresh();
  },
  focusDom: function() {
    if (!this.isCalc) { return; }
    this.focus = 'dom';
    this.refresh();
  },
  focusPar: function() {
    this.focus = 'par';
    this.refresh();
  },
  onKey: function(ch) {
    if (!ch) { return; }
    if (this.focus === 'dom' && this.isCalc) {
      this.dom = this.dom + ch;
    } else if (this.focus === 'par') {
      this.par = this.par + ch;
    } else {
      this.expr = this.expr + ch;
    }
    this.refresh();
  },
  onBackspace: function() {
    if (this.focus === 'dom' && this.isCalc) {
      if (this.dom.length > 0) { this.dom = this.dom.slice(0, this.dom.length - 1); }
    } else if (this.focus === 'par') {
      if (this.par.length > 0) { this.par = this.par.slice(0, this.par.length - 1); }
    } else if (this.expr.length > 0) {
      this.expr = this.expr.slice(0, this.expr.length - 1);
    }
    this.refresh();
  },
  onClear: function() {
    if (this.focus === 'dom' && this.isCalc) {
      this.dom = '';
    } else if (this.focus === 'par') {
      this.par = '';
    } else {
      this.expr = '';
    }
    this.refresh();
  },
  onRecognize: function() {
    if (!this.isCalc) {
      router.replace({ uri: 'pages/dom/dom', params: { expr: this.expr, par: this.par } });
    } else {
      router.replace({ uri: 'pages/result/result', params: { expr: this.expr, dom: this.dom, par: this.par } });
    }
  },
  onHome: function() {
    router.replace({ uri: 'pages/home/home' });
  },
  onKbMore: function() {
    var toMore = this.kbMain;
    this.kbMain = !toMore;
    this.kbMore = toMore;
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
  kdiv: function() { this.onKey('/'); },
  klb: function() { this.onKey('['); },
  krb: function() { this.onKey(']'); },
  kcomma: function() { this.onKey(','); },
  kinf: function() { this.onKey('∞'); },
  kcup: function() { this.onKey('∪'); },
  kin: function() { this.onKey('∈'); },
  kle: function() { this.onKey('≤'); },
  kge: function() { this.onKey('≥'); },
  klt: function() { this.onKey('<'); },
  kgt: function() { this.onKey('>'); },
  keq: function() { this.onKey('='); },
  ksemi: function() { this.onKey(';'); },
  ka: function() { this.onKey('a'); },
  kb: function() { this.onKey('b'); },
  kc: function() { this.onKey('c'); },
  kd: function() { this.onKey('d'); },
  kk: function() { this.onKey('k'); },
  km: function() { this.onKey('m'); },
  kn: function() { this.onKey('n'); },
  kt: function() { this.onKey('t'); },
  kp: function() { this.onKey('p'); },
  kq: function() { this.onKey('q'); },
  kr: function() { this.onKey('r'); },
  ks: function() { this.onKey('s'); }
};
