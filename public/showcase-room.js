// The showcase iframe supplies the practice board. Give each traveler their
// own seat without joining a room or opening a transport.
window.showcaseRoom = function(kind, role) {
  delete s.localPlayers;
  delete s.localExtra;
  const actor = role === 'actor';
  const players = s.p.map((p, i) => ({id:'sample-' + i, name:p.name, online:true}));
  const seats = players.map(p => p.id);
  const match = {game:s, decision:s.a, prompt:null, castIndex:null};
  const to = 1;
  online = {
    code:'SAMPLE', revision:1, players, seats, host:seats[s.a],
    you:seats[actor ? s.a : to], match,
  };
  // Keep this perspective when the mock session closes to play the handoff.
  practice.momentViewer = seats.indexOf(online.you);
  session = {ready:false, outbox:[], offering:null};

  // A regular gift keeps the sender's portrait picker open across the
  // room update. A Shepherd send closes it before the recipient answers.
  if (kind === 'gift' && actor) {
    render();
    Skyward.transferMenu(false, to);
  }
  if (kind === 'gift' || kind === 'send') {
    const shepherd = kind === 'send';
    const guide = shepherd ? Guide.Weaver : Guide.Seer;
    match.prompt = {kind:'gift', to, guide, shepherd};
  } else if (kind === 'request') {
    match.prompt = {kind:'request', to};
  } else if (kind === 'martyr') {
    commands.move(1);
    match.prompt = {kind:'martyr', to, guide:Guide.Martyr, shepherd:false};
  } else if (kind === 'guardian') {
    // The Guardian's decision belongs to the pending Fall itself.
    commands.move(-2);
  }
  match.decision = match.prompt?.to ?? guardianOwner();
  render();
  if (kind === 'gift' && actor) giftPicker()?.refreshGift();
  if (kind === 'request' && !actor) {
    session.shepherdShown = online.revision;
    answerShepherd(to, true, role === 'pick');
  }
};
