import storage from '@system.storage';

var KEY = 'functionstudy_nav_params';

export function saveParams(params, done) {
  var value = JSON.stringify(params || {});
  storage.set({
    key: KEY,
    value: value,
    success: function() {
      if (done) { done(); }
    },
    fail: function() {
      if (done) { done(); }
    }
  });
}

export function loadParams(callback) {
  storage.get({
    key: KEY,
    success: function(data) {
      var p = {};
      try {
        p = JSON.parse(data || '{}');
      } catch (e) {
        p = {};
      }
      callback(p);
    },
    fail: function() {
      callback({});
    }
  });
}
