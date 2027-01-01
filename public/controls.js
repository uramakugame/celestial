// Board controls and prompts share the same button surface. The container
// owns layout, including how many choices fit in a row on a small screen.
window.CelestialControls = (() => {
  function classes(variant = '') {
    return variant ? 'actionButton ' + variant : 'actionButton';
  }

  // Icons come from the game. Traveler names and other text are always escaped.
  function content({ label, icon = '', caption }) {
    return icon + '<span>' + esc(label) + (caption ? '<small>' + esc(caption) + '</small>' : '') + '</span>';
  }

  function create(variant, spec) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = classes(spec.className ? variant + ' ' + spec.className : variant);
    if (spec.option) el.dataset.option = spec.option;
    if (spec.spoken) el.setAttribute('aria-label', spec.spoken);
    el.innerHTML = content(spec);
    if (spec.disabled) el.disabled = true;
    else el.onclick = spec.onSelect;
    return el;
  }

  // Preserve the keyboard starting point and screen-reader context without
  // making a default selection look deliberate. The next Tab or arrow move
  // uses native focus again, even when it later returns to this control.
  function focusEntry(target, options) {
    if (!target || document.activeElement === target && target.dataset.entryFocus != null) return;
    target.dataset.entryFocus = '';
    target.focus(options);
    const reset = () => { delete target.dataset.entryFocus; };
    if (document.activeElement === target) target.addEventListener('blur', reset, {once:true});
    else reset();
  }

  return Object.freeze({
    classes, content, focusEntry,
    choice: spec => create('choice', spec),
    turnOption: spec => create('turnOption', spec),
  });
})();
