// A lost connection holds the current turn, never the animation clock.
// The room remains authoritative. Reconnecting restores the same view and choices.
window.JourneyPause = (() => {
  const panel = $('wayHome'), icon = $('wayMarker'), open = $('wayRoom'), line = $('wayMessage');
  let seat = null, rehearsal = false, priorFocus;
  const active = () => seat !== null;
  function present(i, self) {
    if (i === seat && i === null) return;
    const first = !active();
    seat = i;
    panel.hidden = !active();
    mainTable.inert = active();
    document.body.classList.toggle('findingWay', active());
    if (active()) {
      if (first) {
        priorFocus = document.activeElement;
        if (m.open && !m.querySelector('#leaveRoom')) closeDialog();
        if ($('opening').open) $('opening').close();
        const sound = $('soundPanel');
        if (sound?.hidePopover && sound.matches(':popover-open')) sound.hidePopover();
      }
      if (!document.body.classList.contains('is-world')) icon.hidden = false;
      const copy = self ? 'You’re finding your way back…' : who(i) + ' is finding their way back…';
      if (line.textContent !== copy) line.textContent = copy;
      open.textContent = rehearsal ? 'Rejoin the journey' : 'Room';
      open.hidden = !!self;
      if (first && !m.open) window.CelestialControls.focusEntry(self ? line : open, {preventScroll:true});
    } else {
      icon.hidden = true;
      if (!m.open && !mainTable.hidden && online?.match?.game.phase !== 'end') {
        if (priorFocus?.isConnected && mainTable.contains?.(priorFocus)) priorFocus.focus({preventScroll:true});
        else focusDecision();
      }
      priorFocus = null;
    }
    window.CelestialWorld?.holdForTraveler?.(seat);
    window.CelestialReactions?.sync();
  }
  function sync() {
    if (rehearsal) return;
    const person = online?.match && pausedTraveler();
    if (!person || online.match.game.phase === 'end') return present(null);
    // A player may own two travelers. Prefer the one making a choice.
    const i = [online.match.decision, s.a, ...s.p.keys()].find(n => online.seats[n] === person.id);
    if (i != null) present(i, online.you === person.id);
  }
  function mark(position, width, height) {
    if (!position || position.x < 0 || position.x > width || position.y < 0 || position.y > height) {
      icon.hidden = true;
      return;
    }
    icon.hidden = false;
    icon.style.left = position.x + 'px';
    icon.style.top = Math.max(44, position.y - position.size * 1.12 - 12) + 'px';
  }
  open.onclick = () => {
    if (rehearsal) { rehearsal = false; present(null); }
    else if (online && active()) roomDetails();
  };
  return {sync, active, mark,
    preview(i) {
      if (online || !practice || typeof journeyPreview === 'undefined' || !journeyPreview) return;
      rehearsal = true;
      present(i, false);
    }
  };
})();
