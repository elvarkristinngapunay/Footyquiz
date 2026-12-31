// Which football a lobby asks about. The maker picks one or two of the three eras in Setup; all three is the normal game ('').
// The eras are the same three decks as everywhere else in the game: Legends, 2000s era, Current players (data/decks.js).
(function(root){
  const ERAS = { legends:['Legends', 'The all-time greats'], era:['2000s era', 'Retired stars'], modern:['Current players', 'Still playing'] };
  const has = (eras, one) => !eras || eras.split('+').includes(one);
  // lists and matches go by their year instead of a player
  const year = (eras, y) => has(eras, y < 2000 ? 'legends' : y < 2015 ? 'era' : 'modern');

  // Retired players the quizzes use who are in neither deck. Somebody we cannot place is only asked about in a normal game.
  const RETIRED = ['Xabi Alonso','Emmanuel Adebayor','Juan Sebastián Verón','Edgar Davids','Peter Schmeichel','Henrik Larsson','Javier Mascherano','Luís Figo','Ronaldo'];
  const GREATS = ['Peter Schmeichel','Henrik Larsson','Edgar Davids','Ronaldo'], BEFORE_2000 = ['Eric Cantona'];
  let decks = null;
  function player(eras){
    if(!eras) return () => true;
    if(!decks){
      const set = (list, more) => new Set(list.map(p => p.name).concat(more).map(_foldName));
      decks = { modern:set(deckCurrent(), []), legends:set(deckLegends(), [...DECK_PRE2000, ...DECK_LEGENDS_BOTH, ...GREATS, ...BEFORE_2000]), era:set(deckEra(), RETIRED) };
    }
    return name => { const n = _foldName(name); return decks.modern.has(n) ? has(eras, 'modern') : has(eras, 'legends') && decks.legends.has(n) || has(eras, 'era') && decks.era.has(n); };
  }
  const label = eras => eras ? eras.split('+').map(k => ERAS[k][0]).join(' + ') : '';
  root.roomEra = { ERAS, has, year, player, label };
})(window);
