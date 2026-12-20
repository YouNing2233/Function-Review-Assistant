import router from '@system.router';

export default {
  data: {
    expr: '',
    hasExpr: false,
    isEmpty: true,
    mode: 'calc',
    pageTitle: '函数计算器',
    subtitle: '自己输入解析式，可带定义域',
    btnLabel: '识别函数',
    hintText: '如 1/√x(0,10) 或 (x+1)/(x-1)'
  },
  onInit: function() {
    var m = '';
    if (typeof router.getParams === 'function') {
      try {
        var p = router.getParams();
        if (p && p.mode === 'dom') { m = 'dom'; }
      } catch (e) {
        m = '';
      }
    }
    if (m !== 'dom' && this.mode === 'dom') { m = 'dom'; }
    if (m !== 'dom') { m = 'calc'; }
    this.mode = m;
    if (m === 'dom') {
      this.pageTitle = '求定义域';
      this.subtitle = '输入解析式，逐步求自然定义域';
      this.btnLabel = '求定义域';
      this.hintText = '如 1/√x 或 √(x+1) 或 (x+1)/(x-1)';
    } else {
      this.pageTitle = '函数计算器';
      this.subtitle = '自己输入解析式，可带定义域';
      this.btnLabel = '识别函数';
      this.hintText = '如 1/√x(0,10) 或 (x+1)/(x-1)';
    }
    this.refreshExpr();
  },
  refreshExpr: function() {
    this.hasExpr = (this.expr !== '');
    this.isEmpty = (this.expr === '');
  },
  onKey: function(ch) {
    if (!ch) { return; }
    this.expr = this.expr + ch;
    this.refreshExpr();
  },
  onBackspace: function() {
    if (this.expr && this.expr.length > 0) {
      this.expr = this.expr.slice(0, this.expr.length - 1);
    }
    this.refreshExpr();
  },
  onClear: function() {
    this.expr = '';
    this.refreshExpr();
  },
  onRecognize: function() {
    if (this.mode === 'dom') {
      router.replace({ uri: 'pages/dom/dom', params: { expr: this.expr } });
    } else {
      router.replace({ uri: 'pages/result/result', params: { expr: this.expr } });
    }
  },
  onHome: function() {
    router.replace({ uri: 'pages/home/home' });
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
  kf: function() { this.onKey('f'); },
  klp: function() { this.onKey('('); },
  kx: function() { this.onKey('x'); },
  krp: function() { this.onKey(')'); },
  keq: function() { this.onKey('='); },
  kplus: function() { this.onKey('+'); },
  kminus: function() { this.onKey('-'); },
  kmul: function() { this.onKey('*'); },
  kdiv: function() { this.onKey('/'); },
  ksqrt: function() { this.onKey('√'); },
  kpow: function() { this.onKey('^'); },
  kdot: function() { this.onKey('.'); },
  kinf: function() { this.onKey('∞'); },
  kneg: function() { this.onKey('−'); },
  klb: function() { this.onKey('['); },
  krb: function() { this.onKey(']'); },
  kcomma: function() { this.onKey(','); },
  kcup: function() { this.onKey('∪'); },
  kin: function() { this.onKey('∈'); }
};
