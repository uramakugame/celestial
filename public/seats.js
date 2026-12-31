// Alternate control where possible, including the traveler shared by a trio.
function travelerSeats(ids, doubleId = ids[0]) {
  if (ids.length === 3) {
    const extra = ids.includes(doubleId) ? doubleId : ids[0];
    const others = ids.filter((id) => id !== extra);
    return [extra, others[0], extra, others[1]];
  }
  if (![1, 2, 4].includes(ids.length)) throw Error('Choose one to four players.');
  return Array.from({ length: 4 }, (_, i) => ids[i % ids.length]);
}

// A room uses player names even when travelers have a custom appearance.
function travelerNames(players, seats) {
  const owners = new Map(players.map(({ id, name }) => [id, name]));
  const names = seats.map((id, i) => {
    const name = owners.get(id);
    if (seats.indexOf(id) === seats.lastIndexOf(id)) return name;
    return name + ' ' + seats.slice(0, i + 1).filter((seat) => seat === id).length;
  });
  // A player may already be named, for example, "Ana 1".
  const collision = new Set(names.map((name) => name.toLowerCase())).size < 4;
  return collision ? seats.map((id, i) => (i + 1) + ' · ' + owners.get(id)) : names;
}

if (typeof module !== 'undefined') module.exports = { travelerSeats, travelerNames };
