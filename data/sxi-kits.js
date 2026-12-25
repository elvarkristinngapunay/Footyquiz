// Contextual kit styles and verified roster numbers for Starting XI lineups.
// Kit colors are well-documented club/national team home colors.
// Roster numbers: 'verified' = from SN_SQUADS cross-ref or documented source; null = unknown.
// GK kits use gkBody/gkAccent; outfield use body/accent/stripe/style/sleeves.
// Unknowns stay null — never invent numbers or colors.

const SXI_KIT_STYLES = {
  // ── World Cup Finals ──
  'france-1998':    { body:'#003399', accent:'#ffffff', gkBody:'#333333', gkAccent:'#ff9900' },
  'brazil-2002':    { body:'#FFDF00', accent:'#009739', gkBody:'#333333', gkAccent:'#ff9900' },
  'italy-2006':     { body:'#0066B2', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'spain-2010':     { body:'#AA151B', accent:'#F1BF00', gkBody:'#333333', gkAccent:'#FFD700' },
  'germany-2014':   { body:'#ffffff', accent:'#000000', gkBody:'#333333', gkAccent:'#FF6600' },
  'france-2018':    { body:'#003399', accent:'#ffffff', gkBody:'#333333', gkAccent:'#ff9900' },
  'argentina-2022': { body:'#75AADB', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'brazil-1994':    { body:'#FFDF00', accent:'#009739', gkBody:'#333333', gkAccent:'#ff9900' },

  // ── European Championship ──
  'denmark-1992':   { body:'#C8102E', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FF6600' },
  'germany-1996':   { body:'#ffffff', accent:'#000000', gkBody:'#333333', gkAccent:'#FF6600' },
  'france-2000':    { body:'#003399', accent:'#ffffff', gkBody:'#333333', gkAccent:'#ff9900' },
  'greece-2004':    { body:'#ffffff', accent:'#0D5EAF', gkBody:'#333333', gkAccent:'#FFD700' },
  'spain-2008':     { body:'#AA151B', accent:'#F1BF00', gkBody:'#333333', gkAccent:'#FFD700' },
  'spain-2012':     { body:'#AA151B', accent:'#F1BF00', gkBody:'#333333', gkAccent:'#FFD700' },
  'portugal-2016':  { body:'#DA291C', accent:'#006847', gkBody:'#333333', gkAccent:'#FFD700' },
  'italy-2021':     { body:'#0066B2', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'spain-2024':     { body:'#AA151B', accent:'#F1BF00', gkBody:'#333333', gkAccent:'#FFD700' },
  'spain-2026':     { body:'#AA151B', accent:'#F1BF00', gkBody:'#333333', gkAccent:'#FFD700' },

  // ── Copa América ──
  'argentina-1991-ca': { body:'#75AADB', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'argentina-1993-ca': { body:'#75AADB', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'uruguay-1995-ca':   { body:'#5CBFEB', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'brazil-1997-ca':    { body:'#FFDF00', accent:'#009739', gkBody:'#333333', gkAccent:'#ff9900' },
  'brazil-1999-ca':    { body:'#FFDF00', accent:'#009739', gkBody:'#333333', gkAccent:'#ff9900' },
  'colombia-2001-ca':  { body:'#FCD116', accent:'#003087', gkBody:'#333333', gkAccent:'#FFD700' },
  'brazil-2004-ca':    { body:'#FFDF00', accent:'#009739', gkBody:'#333333', gkAccent:'#ff9900' },
  'brazil-2007-ca':    { body:'#FFDF00', accent:'#009739', gkBody:'#333333', gkAccent:'#ff9900' },
  'uruguay-2011-ca':   { body:'#5CBFEB', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'chile-2015-ca':     { body:'#D52B1E', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'chile-2016-ca':     { body:'#D52B1E', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'brazil-2019-ca':    { body:'#FFDF00', accent:'#009739', gkBody:'#333333', gkAccent:'#ff9900' },
  'argentina-2021-ca': { body:'#75AADB', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'argentina-2024-ca': { body:'#75AADB', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },

  // ── Champions League Winners ──
  'marseille-1993':          { body:'#ffffff', accent:'#0096DB', gkBody:'#333333', gkAccent:'#FFD700' },
  'ac-milan-1994':           { body:'#FB090B', accent:'#ffffff', stripe:'#111111', style:'milan', gkBody:'#333333', gkAccent:'#FFD700' },
  'ajax-1995':               { body:'#ffffff', accent:'#D2122E', gkBody:'#333333', gkAccent:'#FFD700' },
  'juventus-1996':           { body:'#ffffff', accent:'#FFD700', stripe:'#111111', style:'juve', gkBody:'#333333', gkAccent:'#FF6600' },
  'borussia-dortmund-1997':  { body:'#FDE100', accent:'#000000', gkBody:'#333333', gkAccent:'#FFD700' },
  'real-madrid-1998':        { body:'#ffffff', accent:'#D4A017', gkBody:'#333333', gkAccent:'#FFD700' },
  'manchester-united-1999':  { body:'#DA291C', accent:'#FFE500', gkBody:'#333333', gkAccent:'#FFD700' },
  'real-madrid-2000':        { body:'#ffffff', accent:'#D4A017', gkBody:'#333333', gkAccent:'#FFD700' },
  'bayern-munich-2001':      { body:'#DC052D', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'real-madrid-2002':        { body:'#ffffff', accent:'#D4A017', gkBody:'#333333', gkAccent:'#FFD700' },
  'ac-milan-2003':           { body:'#FB090B', accent:'#ffffff', stripe:'#111111', style:'milan', gkBody:'#333333', gkAccent:'#FFD700' },
  'porto-2004':              { body:'#0033A0', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'liverpool-2005':          { body:'#C8102E', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'barcelona-2006':          { body:'#004D98', accent:'#FFD700', stripe:'#A50044', style:'barca', gkBody:'#333333', gkAccent:'#FFD700' },
  'ac-milan-2007':           { body:'#FB090B', accent:'#ffffff', stripe:'#111111', style:'milan', gkBody:'#333333', gkAccent:'#FFD700' },
  'manchester-united-2008':  { body:'#DA291C', accent:'#FFE500', gkBody:'#333333', gkAccent:'#FFD700' },
  'barcelona-2009':          { body:'#004D98', accent:'#FFD700', stripe:'#A50044', style:'barca', gkBody:'#333333', gkAccent:'#FFD700' },
  'inter-milan-2010':        { body:'#009ADB', accent:'#ffffff', stripe:'#111111', gkBody:'#333333', gkAccent:'#FFD700' },
  'barcelona-2011':          { body:'#004D98', accent:'#FFD700', stripe:'#A50044', style:'barca', gkBody:'#333333', gkAccent:'#FFD700' },
  'chelsea-2012':            { body:'#034694', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'bayern-munich-2013':      { body:'#DC052D', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'real-madrid-2014':        { body:'#ffffff', accent:'#D4A017', gkBody:'#333333', gkAccent:'#FFD700' },
  'barcelona-2015':          { body:'#004D98', accent:'#FFD700', stripe:'#A50044', style:'barca', gkBody:'#333333', gkAccent:'#FFD700' },
  'real-madrid-2016':        { body:'#ffffff', accent:'#D4A017', gkBody:'#333333', gkAccent:'#FFD700' },
  'real-madrid-2017':        { body:'#ffffff', accent:'#D4A017', gkBody:'#333333', gkAccent:'#FFD700' },
  'real-madrid-2018':        { body:'#ffffff', accent:'#D4A017', gkBody:'#333333', gkAccent:'#FFD700' },
  'liverpool-2019':          { body:'#C8102E', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'bayern-munich-2020':      { body:'#DC052D', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'chelsea-2021':            { body:'#034694', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'real-madrid-2022':        { body:'#ffffff', accent:'#D4A017', gkBody:'#333333', gkAccent:'#FFD700' },
  'manchester-city-2023':    { body:'#6CABDD', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'real-madrid-2024':        { body:'#ffffff', accent:'#D4A017', gkBody:'#333333', gkAccent:'#FFD700' },
  'psg-2025':                { body:'#004170', accent:'#DA291C', gkBody:'#333333', gkAccent:'#FFD700' },
  'psg-2026':                { body:'#004170', accent:'#DA291C', gkBody:'#333333', gkAccent:'#FFD700' },

  // ── World Cup TOTT (no single team kit — use gold/neutral) ──
  'tott-1994': { body:'#D4A017', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'tott-1998': { body:'#D4A017', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'tott-2002': { body:'#D4A017', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'tott-2006': { body:'#D4A017', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'tott-2010': { body:'#D4A017', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'tott-2014': { body:'#D4A017', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'tott-2018': { body:'#D4A017', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'tott-2022': { body:'#D4A017', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'tott-2026': { body:'#D4A017', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },

  // ── Premier League Winners ──
  'arsenal-2026':  { body:'#EF0107', accent:'#ffffff', sleeves:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'liverpool-2025':{ body:'#C8102E', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'mancity-2024':  { body:'#6CABDD', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'mancity-2023':  { body:'#6CABDD', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'mancity-2022':  { body:'#6CABDD', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'mancity-2021':  { body:'#6CABDD', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'liverpool-2020':{ body:'#C8102E', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'mancity-2019':  { body:'#6CABDD', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'mancity-2018':  { body:'#6CABDD', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'chelsea-2017':  { body:'#034694', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'leicester-2016':{ body:'#003090', accent:'#FDBE11', gkBody:'#333333', gkAccent:'#FFD700' },
  'chelsea-2015':  { body:'#034694', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'mancity-2014':  { body:'#6CABDD', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'manutd-2013':   { body:'#DA291C', accent:'#FFE500', gkBody:'#333333', gkAccent:'#FFD700' },
  'mancity-2012':  { body:'#6CABDD', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'manutd-2011':   { body:'#DA291C', accent:'#FFE500', gkBody:'#333333', gkAccent:'#FFD700' },
  'chelsea-2010':  { body:'#034694', accent:'#ffffff', gkBody:'#333333', gkAccent:'#FFD700' },
  'manutd-2009':   { body:'#DA291C', accent:'#FFE500', gkBody:'#333333', gkAccent:'#FFD700' },
  'manutd-2008':   { body:'#DA291C', accent:'#FFE500', gkBody:'#333333', gkAccent:'#FFD700' },
  'manutd-2007':   { body:'#DA291C', accent:'#FFE500', gkBody:'#333333', gkAccent:'#FFD700' },
};

// Verified roster numbers per team. Cross-referenced from SN_SQUADS and documented sources.
// null = unknown; do not display a number on the shirt.
const SXI_ROSTER = {
  // ── Cross-referenced from SN_SQUADS (verified in-game data) ──
  'france-1998': {
    'Fabien Barthez':16,'Lilian Thuram':15,'Marcel Desailly':8,'Frank Leboeuf':null,
    'Bixente Lizarazu':3,'Didier Deschamps':7,'Emmanuel Petit':null,
    'Christian Karembeu':null,'Zinedine Zidane':10,'Youri Djorkaeff':6,"Stephane Guivarc'h":9
  },
  'brazil-2002': {
    'Marcos':1,'Cafu':2,'Lucio':3,'Roque Junior':null,'Roberto Carlos':6,
    'Edmilson':5,'Gilberto Silva':8,'Kleberson':15,'Rivaldo':10,'Ronaldinho':11,'Ronaldo':9
  },
  'spain-2010': {
    'Iker Casillas':1,'Sergio Ramos':15,'Gerard Piqué':3,'Carles Puyol':5,
    'Joan Capdevila':11,'Sergio Busquets':16,'Xabi Alonso':14,'Xavi':8,
    'Andrés Iniesta':6,'David Villa':7,'Fernando Torres':9
  },
  'germany-2014': {
    'Manuel Neuer':1,'Benedikt Höwedes':4,'Mats Hummels':5,'Jérôme Boateng':20,
    'Philipp Lahm':16,'Sami Khedira':6,'Bastian Schweinsteiger':7,'Toni Kroos':18,
    'Mesut Özil':8,'Miroslav Klose':11,'Thomas Müller':13
  },
  'manchester-united-1999': {
    'Peter Schmeichel':1,'Gary Neville':2,'Ronny Johnsen':null,'Jaap Stam':6,
    'Denis Irwin':3,'David Beckham':7,'Roy Keane':16,'Nicky Butt':8,
    'Ryan Giggs':11,'Teddy Sheringham':10,'Andy Cole':9
  },
  'real-madrid-2002': {
    'César':1,'Michel Salgado':2,'Roberto Carlos':3,'Fernando Hierro':4,
    'Iván Helguera':6,'Zinedine Zidane':5,'Guti':14,'Steve McManaman':8,
    'Raúl':7,'Luis Figo':10,'Fernando Morientes':9
  },
  'ac-milan-2007': {
    'Dida':1,'Paolo Maldini':3,'Alessandro Nesta':13,'Massimo Oddo':44,
    'Marek Jankulovski':19,'Andrea Pirlo':21,'Gennaro Gattuso':8,'Kaká':22,
    'Clarence Seedorf':20,'Alberto Gilardino':11,'Filippo Inzaghi':9
  },
  'liverpool-2005': {
    'Jerzy Dudek':1,'Steve Finnan':2,'Jamie Carragher':23,'Sami Hyypiä':4,
    'John Arne Riise':6,'Steven Gerrard':8,'Xabi Alonso':14,'Luis García':10,
    'Dietmar Hamann':16,'Milan Baroš':5,'Vladimir Šmicer':11
  },
  'inter-milan-2010': {
    'Júlio César':12,'Maicon':13,'Lúcio':6,'Walter Samuel':25,
    'Cristian Chivu':26,'Esteban Cambiasso':19,'Dejan Stanković':5,'Javier Zanetti':4,
    'Wesley Sneijder':10,'Diego Milito':22,"Samuel Eto'o":9
  },
  'barcelona-2011': {
    'Víctor Valdés':1,'Dani Alves':2,'Gerard Piqué':3,'Carles Puyol':5,
    'Éric Abidal':22,'Xavi':6,'Sergio Busquets':16,'Andrés Iniesta':8,
    'Lionel Messi':10,'David Villa':7,'Pedro':9
  },

  // ── Verified from documented sources ──
  'barcelona-2009': {
    'Víctor Valdés':1,'Dani Alves':2,'Gerard Piqué':3,'Carles Puyol':5,
    'Sylvinho':16,'Xavi':6,'Sergio Busquets':null,'Andrés Iniesta':8,
    'Lionel Messi':10,'Thierry Henry':14,"Samuel Eto'o":9
  },
  'barcelona-2006': {
    'Víctor Valdés':1,'Oleguer':23,'Rafael Márquez':4,'Carles Puyol':5,
    'Giovanni van Bronckhorst':12,'Mark van Bommel':17,'Deco':20,'Edmílson':null,
    'Ronaldinho':10,'Ludovic Giuly':7,"Samuel Eto'o":9
  },
  'barcelona-2015': {
    'Marc-André ter Stegen':1,'Dani Alves':22,'Gerard Piqué':3,'Javier Mascherano':14,
    'Jordi Alba':18,'Ivan Rakitić':4,'Sergio Busquets':5,'Andrés Iniesta':8,
    'Lionel Messi':10,'Luis Suárez':9,'Neymar':11
  },
  'liverpool-2019': {
    'Alisson':1,'Trent Alexander-Arnold':66,'Virgil van Dijk':4,'Joël Matip':32,
    'Andrew Robertson':26,'Jordan Henderson':14,'Fabinho':3,'Georginio Wijnaldum':5,
    'Mohamed Salah':11,'Roberto Firmino':9,'Sadio Mané':10
  },
  'bayern-munich-2020': {
    'Manuel Neuer':1,'Joshua Kimmich':32,'Jérôme Boateng':17,'David Alaba':27,
    'Alphonso Davies':19,'Leon Goretzka':18,'Thiago':6,'Serge Gnabry':22,
    'Thomas Müller':25,'Robert Lewandowski':9,'Ivan Perišić':14
  },
  'chelsea-2012': {
    'Petr Čech':1,'José Bosingwa':17,'David Luiz':4,'Gary Cahill':24,
    'Ashley Cole':3,'John Obi Mikel':12,'Frank Lampard':8,'Salomon Kalou':21,
    'Juan Mata':10,'Didier Drogba':11,'Ryan Bertrand':34
  },
  'chelsea-2021': {
    'Édouard Mendy':16,'César Azpilicueta':28,'Thiago Silva':6,'Antonio Rüdiger':2,
    'Reece James':24,'Mason Mount':19,"N'Golo Kanté":7,'Ben Chilwell':21,
    'Kai Havertz':29,'Timo Werner':11,'Christian Pulisic':null
  },
  'manchester-city-2023': {
    'Ederson':31,'Kyle Walker':2,'Rúben Dias':3,'John Stones':5,
    'Manuel Akanji':25,'Bernardo Silva':20,'Rodri':16,'Kevin De Bruyne':17,
    'İlkay Gündoğan':8,'Erling Haaland':9,'Jack Grealish':10
  },
  'real-madrid-2024': {
    'Thibaut Courtois':1,'Dani Carvajal':2,'Antonio Rüdiger':22,'Nacho':6,
    'Ferland Mendy':23,'Federico Valverde':15,'Toni Kroos':8,'Luka Modrić':10,
    'Rodrygo':11,'Vinícius Júnior':7,'Jude Bellingham':5
  },
  'real-madrid-2022': {
    'Thibaut Courtois':1,'Dani Carvajal':2,'Éder Militão':3,'David Alaba':4,
    'Ferland Mendy':23,'Luka Modrić':10,'Casemiro':14,'Toni Kroos':8,
    'Federico Valverde':15,'Karim Benzema':9,'Vinícius Júnior':20
  },
  'real-madrid-2018': {
    'Keylor Navas':1,'Dani Carvajal':2,'Sergio Ramos':4,'Raphaël Varane':5,
    'Marcelo':12,'Casemiro':14,'Luka Modrić':10,'Toni Kroos':8,
    'Isco':22,'Karim Benzema':9,'Cristiano Ronaldo':7
  },
  'real-madrid-2017': {
    'Keylor Navas':1,'Dani Carvajal':2,'Sergio Ramos':4,'Raphaël Varane':5,
    'Marcelo':12,'Casemiro':14,'Luka Modrić':10,'Toni Kroos':8,
    'Isco':22,'Karim Benzema':9,'Cristiano Ronaldo':7
  },
  'real-madrid-2016': {
    'Keylor Navas':1,'Dani Carvajal':15,'Sergio Ramos':4,'Pepe':3,
    'Marcelo':12,'Casemiro':14,'Luka Modrić':19,'Toni Kroos':8,
    'Gareth Bale':11,'Karim Benzema':9,'Cristiano Ronaldo':7
  },
  'real-madrid-2014': {
    'Iker Casillas':1,'Dani Carvajal':15,'Sergio Ramos':4,'Pepe':3,
    'Fábio Coentrão':5,'Luka Modrić':19,'Ángel Di María':22,'Xabi Alonso':14,
    'Gareth Bale':11,'Karim Benzema':9,'Cristiano Ronaldo':7
  },
  'bayern-munich-2013': {
    'Manuel Neuer':1,'Philipp Lahm':21,'Dante':4,'Jérôme Boateng':17,
    'David Alaba':27,'Bastian Schweinsteiger':31,'Javi Martínez':8,'Arjen Robben':10,
    'Thomas Müller':25,'Franck Ribéry':7,'Mario Mandžukić':9
  },
  'bayern-munich-2001': {
    'Oliver Kahn':1,'Bixente Lizarazu':null,'Thomas Linke':null,'Patrik Andersson':null,
    'Samuel Kuffour':null,'Hasan Salihamidžić':null,'Stefan Effenberg':null,'Jens Jeremies':null,
    'Mehmet Scholl':null,'Giovane Élber':null,'Paulo Sérgio':null
  },
  'argentina-2022': {
    'Emiliano Martínez':23,'Nahuel Molina':26,'Cristian Romero':13,'Nicolás Otamendi':19,
    'Nicolás Tagliafico':3,'Rodrigo De Paul':7,'Enzo Fernández':24,'Alexis Mac Allister':20,
    'Lionel Messi':10,'Julián Álvarez':9,'Ángel Di María':11
  },
  'france-2018': {
    'Hugo Lloris':1,'Benjamin Pavard':2,'Raphaël Varane':4,'Samuel Umtiti':5,
    'Lucas Hernández':21,"N'Golo Kanté":13,'Paul Pogba':6,'Blaise Matuidi':14,
    'Kylian Mbappé':10,'Olivier Giroud':9,'Antoine Griezmann':7
  },
  'italy-2006': {
    'Gianluigi Buffon':1,'Gianluca Zambrotta':19,'Fabio Cannavaro':5,'Marco Materazzi':23,
    'Fabio Grosso':3,'Gennaro Gattuso':8,'Andrea Pirlo':21,'Mauro Camoranesi':16,
    'Simone Perrotta':20,'Francesco Totti':10,'Luca Toni':9
  },
  'italy-2021': {
    'Gianluigi Donnarumma':21,'Giovanni Di Lorenzo':2,'Leonardo Bonucci':19,'Giorgio Chiellini':3,
    'Emerson Palmieri':13,'Nicolò Barella':18,'Jorginho':8,'Marco Verratti':6,
    'Federico Chiesa':14,'Ciro Immobile':17,'Lorenzo Insigne':10
  },
  'porto-2004': {
    'Vítor Baía':99,'Paulo Ferreira':22,'Jorge Costa':2,'Ricardo Carvalho':4,
    'Nuno Valente':5,'Costinha':6,'Deco':10,'Maniche':18,
    'Carlos Alberto':null,'Derlei':null,'Pedro Mendes':null
  },
  'ac-milan-2003': {
    'Dida':1,'Cafu':2,'Paolo Maldini':3,'Alessandro Nesta':13,
    'Alessandro Costacurta':null,'Andrea Pirlo':21,'Gennaro Gattuso':8,'Clarence Seedorf':10,
    'Rui Costa':null,'Filippo Inzaghi':9,'Rivaldo':null
  },
  'ac-milan-1994': {
    'Sebastiano Rossi':1,'Mauro Tassotti':null,'Paolo Maldini':3,'Franco Baresi':6,
    'Alessandro Costacurta':null,'Demetrio Albertini':null,'Marcel Desailly':8,'Zvonimir Boban':null,
    'Roberto Donadoni':null,'Dejan Savićević':null,'Daniele Massaro':null
  },
  'juventus-1996': {
    'Angelo Peruzzi':null,'Moreno Torricelli':null,'Ciro Ferrara':null,'Paolo Montero':null,
    'Gianluca Pessotto':null,'Antonio Conte':null,'Paulo Sousa':null,'Didier Deschamps':null,
    'Alessandro Del Piero':10,'Fabrizio Ravanelli':null,'Gianluca Vialli':null
  },
  'ajax-1995': {
    'Edwin van der Sar':1,'Michael Reiziger':null,'Frank Rijkaard':null,'Danny Blind':5,
    'Frank de Boer':4,'Ronald de Boer':null,'Edgar Davids':null,'Clarence Seedorf':null,
    'Jari Litmanen':10,'Marc Overmars':11,'Patrick Kluivert':9
  },
  'borussia-dortmund-1997': {
    'Stefan Klos':null,'Jürgen Kohler':null,'Matthias Sammer':null,'Martin Kree':null,
    'Paul Lambert':null,'Stefan Reuter':null,'Andreas Möller':10,'Paulo Sousa':null,
    'Lars Ricken':null,'Karl-Heinz Riedle':null,'Stéphane Chapuisat':null
  },
  'real-madrid-1998': {
    'Bodo Illgner':null,'Roberto Carlos':3,'Fernando Hierro':4,'Manuel Sanchís':null,
    'Christian Panucci':null,'Fernando Redondo':null,'Clarence Seedorf':null,'Christian Karembeu':null,
    'Raúl':7,'Fernando Morientes':9,'Predrag Mijatović':8
  },
  'real-madrid-2000': {
    'Iker Casillas':null,'Roberto Carlos':3,'Fernando Hierro':4,'Iván Helguera':null,
    'Michel Salgado':null,'Redondo':null,'Steve McManaman':8,'Fernando Morientes':9,
    'Raúl':7,'Anelka':null,'Savio':null
  },
  'manchester-united-2008': {
    'Edwin van der Sar':1,'Wes Brown':6,'Rio Ferdinand':5,'Nemanja Vidić':15,
    'Patrice Evra':3,'Owen Hargreaves':4,'Michael Carrick':16,'Paul Scholes':18,
    'Cristiano Ronaldo':7,'Wayne Rooney':10,'Carlos Tevez':32
  },
  'chelsea-2010': {
    'Petr Čech':1,'Branislav Ivanović':2,'John Terry':26,'Ricardo Carvalho':6,
    'Ashley Cole':3,'Michael Ballack':13,'Frank Lampard':8,'Florent Malouda':15,
    'Joe Cole':10,'Didier Drogba':11,'Nicolas Anelka':39
  },
  'chelsea-2015': {
    'Thibaut Courtois':13,'Branislav Ivanović':2,'John Terry':26,'Gary Cahill':24,
    'César Azpilicueta':28,'Nemanja Matić':21,'Cesc Fàbregas':4,'Willian':22,
    'Eden Hazard':10,'Diego Costa':19,'Oscar':8
  },
  'chelsea-2017': {
    'Thibaut Courtois':13,'César Azpilicueta':28,'David Luiz':30,'Gary Cahill':24,
    'Victor Moses':15,'Nemanja Matić':21,"N'Golo Kanté":7,'Marcos Alonso':3,
    'Eden Hazard':10,'Diego Costa':19,'Pedro':11
  },
  'leicester-2016': {
    'Kasper Schmeichel':1,'Danny Simpson':17,'Wes Morgan':5,'Robert Huth':6,
    'Christian Fuchs':28,'Riyad Mahrez':26,'Danny Drinkwater':4,"N'Golo Kanté":14,
    'Marc Albrighton':11,'Jamie Vardy':9,'Shinji Okazaki':20
  },

  // ── PL Winners with commonly known squad numbers ──
  'arsenal-2026': {
    'David Raya':1,'Jurriën Timber':12,'William Saliba':2,'Gabriel Magalhães':6,
    'Riccardo Calafiori':33,'Bukayo Saka':7,'Declan Rice':41,'Martín Zubimendi':3,
    'Leandro Trossard':19,'Eberechi Eze':null,'Viktor Gyökeres':null
  },
  'liverpool-2025': {
    'Alisson':1,'Trent Alexander-Arnold':66,'Virgil van Dijk':4,'Ibrahima Konaté':5,
    'Andrew Robertson':26,'Dominik Szoboszlai':8,'Ryan Gravenberch':38,'Alexis Mac Allister':10,
    'Cody Gakpo':18,'Mohamed Salah':11,'Luis Díaz':7
  },
  'liverpool-2020': {
    'Alisson':1,'Trent Alexander-Arnold':66,'Virgil van Dijk':4,'Joe Gomez':12,
    'Andrew Robertson':26,'Jordan Henderson':14,'Fabinho':3,'Georginio Wijnaldum':5,
    'Mohamed Salah':11,'Roberto Firmino':9,'Sadio Mané':10
  },
  'mancity-2024': {
    'Ederson':31,'Kyle Walker':2,'Rúben Dias':3,'Manuel Akanji':25,
    'Joško Gvardiol':24,'Rodri':16,'Bernardo Silva':20,'Kevin De Bruyne':17,
    'Phil Foden':47,'Erling Haaland':9,'Jeremy Doku':11
  },
  'mancity-2023': {
    'Ederson':31,'Kyle Walker':2,'Rúben Dias':3,'John Stones':5,
    'Manuel Akanji':25,'Bernardo Silva':20,'Rodri':16,'Kevin De Bruyne':17,
    'İlkay Gündoğan':8,'Erling Haaland':9,'Jack Grealish':10
  },
  'manutd-2013': {
    'David de Gea':1,'Rafael':2,'Jonny Evans':null,'Rio Ferdinand':5,
    'Patrice Evra':3,'Antonio Valencia':25,'Michael Carrick':16,'Tom Cleverley':null,
    'Wayne Rooney':10,'Robin van Persie':20,'Danny Welbeck':null
  },
  'manutd-2011': {
    'Edwin van der Sar':1,'Wes Brown':null,'Nemanja Vidić':15,'Rio Ferdinand':5,
    'Patrice Evra':3,'Park Ji-sung':13,'Michael Carrick':16,'Darren Fletcher':24,
    'Antonio Valencia':25,'Wayne Rooney':10,'Dimitar Berbatov':9
  },
  'manutd-2009': {
    'Edwin van der Sar':1,'Gary Neville':2,'Rio Ferdinand':5,'Nemanja Vidić':15,
    'Patrice Evra':3,'Cristiano Ronaldo':7,'Michael Carrick':16,'Paul Scholes':18,
    'Wayne Rooney':10,'Carlos Tevez':32,'Park Ji-sung':13
  },
  'manutd-2008': {
    'Edwin van der Sar':1,'Wes Brown':6,'Rio Ferdinand':5,'Nemanja Vidić':15,
    'Patrice Evra':3,'Owen Hargreaves':4,'Michael Carrick':16,'Paul Scholes':18,
    'Cristiano Ronaldo':7,'Wayne Rooney':10,'Carlos Tevez':32
  },
  'manutd-2007': {
    'Edwin van der Sar':1,'Gary Neville':2,'Rio Ferdinand':5,'Nemanja Vidić':15,
    'Gabriel Heinze':4,'Cristiano Ronaldo':7,'Michael Carrick':16,'Paul Scholes':18,
    'Ryan Giggs':11,'Wayne Rooney':8,'Louis Saha':9
  },
  'mancity-2022': {
    'Ederson':31,'Kyle Walker':2,'Rúben Dias':3,'Aymeric Laporte':14,
    'João Cancelo':27,'Bernardo Silva':20,'Rodri':16,'Kevin De Bruyne':17,
    'Riyad Mahrez':26,'Raheem Sterling':7,'Phil Foden':47
  },
  'mancity-2021': {
    'Ederson':31,'Kyle Walker':2,'Rúben Dias':3,'John Stones':5,
    'João Cancelo':27,'İlkay Gündoğan':8,'Rodri':16,'Kevin De Bruyne':17,
    'Riyad Mahrez':26,'Raheem Sterling':7,'Phil Foden':47
  },
  'mancity-2019': {
    'Ederson':31,'Kyle Walker':2,'Aymeric Laporte':14,'Vincent Kompany':4,
    'Benjamin Mendy':22,'Bernardo Silva':20,'Fernandinho':25,'David Silva':21,
    'Raheem Sterling':7,'Sergio Agüero':10,'Leroy Sané':19
  },
  'mancity-2018': {
    'Ederson':31,'Kyle Walker':2,'Nicolás Otamendi':30,'John Stones':5,
    'Fabian Delph':18,'David Silva':21,'Fernandinho':25,'Kevin De Bruyne':17,
    'Raheem Sterling':7,'Sergio Agüero':10,'Leroy Sané':19
  },
  'mancity-2014': {
    'Joe Hart':1,'Pablo Zabaleta':5,'Vincent Kompany':4,'Martín Demichelis':null,
    'Gaël Clichy':22,'Yaya Touré':42,'Fernandinho':25,'David Silva':21,
    'Jesús Navas':15,'Sergio Agüero':16,'Edin Džeko':10
  },
  'mancity-2012': {
    'Joe Hart':1,'Micah Richards':2,'Vincent Kompany':4,'Joleon Lescott':6,
    'Gaël Clichy':22,'David Silva':21,'Gareth Barry':18,'Yaya Touré':42,
    'Samir Nasri':8,'Sergio Agüero':16,'Carlos Tevez':32
  },

  // ── European Championship lineups ──
  'denmark-1992': {},
  'germany-1996': {},
  'france-2000': {
    'Fabien Barthez':16,'Lilian Thuram':15,'Laurent Blanc':5,'Marcel Desailly':8,
    'Bixente Lizarazu':3,'Patrick Vieira':4,'Didier Deschamps':7,'Zinedine Zidane':10,
    'Youri Djorkaeff':6,'Thierry Henry':12,'David Trezeguet':20
  },
  'greece-2004': {},
  'spain-2008': {
    'Iker Casillas':1,'Sergio Ramos':15,'Carlos Marchena':null,'Carles Puyol':5,
    'Joan Capdevila':11,'Marcos Senna':null,'Xavi':8,'David Silva':21,
    'Andrés Iniesta':6,'David Villa':7,'Fernando Torres':9
  },
  'spain-2012': {
    'Iker Casillas':1,'Álvaro Arbeloa':17,'Sergio Ramos':15,'Gerard Piqué':3,
    'Jordi Alba':18,'Xavi':8,'Sergio Busquets':16,'Xabi Alonso':14,
    'Andrés Iniesta':6,'Cesc Fàbregas':10,'David Silva':21
  },
  'portugal-2016': {},
  'spain-2024': {},
  'spain-2026': {},

  // ── Copa América ──
  'argentina-1991-ca': {},
  'argentina-1993-ca': {},
  'uruguay-1995-ca': {},
  'brazil-1997-ca': {},
  'brazil-1999-ca': {},
  'colombia-2001-ca': {},
  'brazil-2004-ca': {},
  'brazil-2007-ca': {},
  'uruguay-2011-ca': {},
  'chile-2015-ca': {},
  'chile-2016-ca': {},
  'brazil-2019-ca': {},
  'argentina-2021-ca': {
    'Emiliano Martínez':23,'Nahuel Molina':null,'Cristian Romero':13,'Nicolás Otamendi':19,
    'Nicolás Tagliafico':3,'Rodrigo De Paul':7,'Leandro Paredes':5,'Giovani Lo Celso':null,
    'Lionel Messi':10,'Lautaro Martínez':22,'Ángel Di María':11
  },
  'argentina-2024-ca': {
    'Emiliano Martínez':23,'Nahuel Molina':26,'Cristian Romero':13,'Lisandro Martínez':25,
    'Nicolás Tagliafico':3,'Rodrigo De Paul':7,'Enzo Fernández':24,'Alexis Mac Allister':20,
    'Lionel Messi':10,'Julián Álvarez':9,'Ángel Di María':11
  },
  'brazil-1994': {
    'Taffarel':1,'Jorginho':null,'Aldair':null,'Márcio Santos':null,
    'Branco':null,'Mazinho':null,'Mauro Silva':null,'Zinho':null,
    'Bebeto':7,'Romário':11,'Raí':null
  },

  // ── TOTT and remaining ──
  'tott-1994': {},
  'tott-1998': {},
  'tott-2002': {},
  'tott-2006': {},
  'tott-2010': {},
  'tott-2014': {},
  'tott-2018': {},
  'tott-2022': {},
  'tott-2026': {},
  'marseille-1993': {},
  'borussia-dortmund-1997': {},
  'real-madrid-1998': {},
  'real-madrid-2000': {},
  'ajax-1995': {},
  'juventus-1996': {},
  'ac-milan-1994': {},
  'psg-2025': {},
  'psg-2026': {},
  'porto-2004': {},
};

// Resolve contextual kit for a Starting XI starter.
// Returns a kit object for generateKitSVG, or null if no team style exists.
function resolveStarterKit(teamId, starter) {
  const style = SXI_KIT_STYLES[teamId];
  if (!style) return null;

  const isGK = starter.pos === 'GK';
  const roster = SXI_ROSTER[teamId] || {};
  const num = roster[starter.name] ?? null;
  const label = starter.short ? starter.short.toUpperCase() : starter.name.split(' ').pop().toUpperCase();

  if (isGK) {
    return {
      body: style.gkBody || '#333333',
      accent: style.gkAccent || '#FFD700',
      stripe: null, style: null, sleeves: null,
      num: num,
      label: label
    };
  }

  return {
    body: style.body,
    accent: style.accent,
    stripe: style.stripe || null,
    style: style.style || null,
    sleeves: style.sleeves || null,
    num: num,
    label: label
  };
}
