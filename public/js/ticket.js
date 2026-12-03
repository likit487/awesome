/* Rider pass page: print handler (kept external so the strict CSP stays clean). */
(function () {
  'use strict';
  var button = document.getElementById('printPass');
  if (button) {
    button.addEventListener('click', function () {
      window.print();
    });
  }
})();
