/**
 * Freeze the board after a round so the result stays visible.
 * Screen is not dimmed. The board can still be scrolled or panned.
 * Далі / Next opens the usual result popup.
 *
 *   KyivResultHold.show({ lang, onNext })
 *   KyivResultHold.hide()
 *   KyivResultHold.setLang(lang)
 *   KyivResultHold.active()
 */
(function () {
  var LABEL = { ua: 'Далі', en: 'Next' };
  var root = null;
  var btn = null;
  var onNext = null;
  var lang = 'ua';

  function ensure() {
    if (root) return root;
    root = document.createElement('div');
    root.id = 'kyivResultHold';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'kyivResultHoldBtn';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var cb = onNext;
      hide();
      if (typeof cb === 'function') cb();
    });
    root.appendChild(btn);
    document.body.appendChild(root);
    return root;
  }

  function paint() {
    if (!btn) return;
    var L = lang === 'en' ? 'en' : 'ua';
    btn.textContent = LABEL[L];
    btn.setAttribute('aria-label', LABEL[L]);
    if (root) root.setAttribute('aria-label', LABEL[L]);
  }

  function show(opts) {
    opts = opts || {};
    lang = opts.lang === 'en' ? 'en' : 'ua';
    onNext = typeof opts.onNext === 'function' ? opts.onNext : null;
    ensure();
    paint();
    root.hidden = false;
    try { btn.focus(); } catch (e) {}
  }

  function hide() {
    onNext = null;
    if (root) root.hidden = true;
  }

  function setLang(next) {
    lang = next === 'en' ? 'en' : 'ua';
    if (root && !root.hidden) paint();
  }

  function active() {
    return !!(root && !root.hidden);
  }

  window.KyivResultHold = {
    show: show,
    hide: hide,
    setLang: setLang,
    active: active,
  };
})();
