import router from '@system.router';

export default {
  data: {
    ver: '1.0.17'
  },
  onCalc: function() {
    router.replace({ uri: 'pages/index/index', params: { mode: 'calc' } });
  },
  onDom: function() {
    router.replace({ uri: 'pages/index/index', params: { mode: 'dom' } });
  },
  onSolve: function() {
    router.replace({ uri: 'pages/solve/solve' });
  }
};
