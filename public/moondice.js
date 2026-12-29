// Present the two values the game has already rolled. The native die buttons,
// captions and dieMenu handlers stay in place, including single-die changes.
(() => {
  'use strict';
  // In the neutral pose one faces the viewer, two faces up and three faces right.
  // Each opposite pair totals seven. The second rotation brings a face forward.
  const turns = [[0,0],[0,0],[-90,0],[0,-90],[0,90],[90,0],[0,180]];
  const pips = [[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  const shell = ['', ...pips.slice(1).map((spots,k) => {
    const n = k+1;
    const inset = spots.map(i => '<i class="mdPip mdP' + i + '"></i>').join('');
    return '<span class="mdFacet mdN' + n + '">' + inset + '</span>';
  })].join('');
  let previous = [0,0];

  function sync() {
    const group = document.querySelector('.stage .dice');
    if (!group) return;
    const dice = s.dice || [0,0];
    group.classList.toggle('unrolled', !s.dice);
    // Compare the faces, not the totals. Oppression still requires a reroll.
    const pair = !!s.dice && s.phase !== 'oppression' && dice[0] === dice[1];
    for (const die of group.querySelectorAll('.die')) {
      const index = die.classList.contains('dark') ? 1 : 0;
      die.classList.toggle('mdFloat', pair);
      if (die.classList.contains('mdReady')) continue;
      const n = dice[index];
      const [x,y] = turns[n] || turns[0];
      const [fromX,fromY] = turns[previous[index]] || turns[0];
      const pose = '--mdX:' + x + 'deg;--mdY:' + y + 'deg;--mdFromX:' + fromX +
        'deg;--mdFromY:' + fromY + 'deg';
      die.insertAdjacentHTML('beforeend',
        '<span aria-hidden="true" class="mdJewel" style="' + pose + '">' +
          '<span class="mdPivot"><span class="mdBody mdShow' + n + '">' +
            shell + '</span></span></span>');
      die.classList.add('mdReady');
    }
    previous = [dice[0],dice[1]];
  }
  function close() {
    previous = [0,0];
    const group = document.querySelector('.stage .dice');
    if (!group) return;
    group.classList.remove('unrolled');
    for (const die of group.querySelectorAll('.mdReady')) {
      die.querySelector('.mdJewel')?.remove();
      die.classList.remove('mdReady', 'mdFloat');
    }
  }
  window.MoonDice = {sync, close};
})();
