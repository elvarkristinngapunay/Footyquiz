// The online room store: a Firebase Realtime Database that has the rules in tools/firebase/
// (project football-rally-game). Leave it empty to hide code games everywhere except on this
// computer's test server. Deploy rule changes with:
//   firebase deploy --only database --project football-rally-game --config tools/firebase/firebase.json
// On this computer the test server (tools/room-server.js) is used, so test games never reach it.
window.FUP_ROOMS = { db:['localhost','127.0.0.1'].includes(location.hostname) ? '' : 'https://football-rally-game-default-rtdb.firebaseio.com' };
