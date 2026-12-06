// Settings for the connection between the two players.
// The defaults work out of the box: nothing to set up.

// Every room code is registered on the PeerJS server as `${ID_PREFIX}${CODE}`.
// The prefix keeps this game's rooms apart from other apps on the shared server.
export const ID_PREFIX = 'allannozomu-tictactoe-';

// Signaling server that introduces the two browsers to each other.
// null = the free public PeerJS cloud server (0.peerjs.com). To run your own
// (https://github.com/peers/peerjs-server), set for example:
//   { host: 'peer.example.com', port: 443, path: '/', secure: true }
export const peerServer = null;

// STUN servers let most players connect directly. They are free and need no setup.
export const iceServers = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
];

// TURN relay: needed when a direct connection is impossible, which is common
// when one player is on mobile data (carrier NAT) or a strict Wi-Fi network.
// Without it you see "ICE failed" / "Negotiation ... failed". Pick ONE option.
//
// Option A: Metered Open Relay (free, 20 GB/month: millions of games).
// Keep the real URL out of git: store it as the repository secret
// TURN_CREDENTIALS_URL and the deploy workflow (.github/workflows/pages.yml)
// writes it in place of the placeholder below. For local testing you can
// paste it here, but do not commit it. It looks like:
//   'https://YOURAPP.metered.live/api/v1/turn/credentials?apiKey=YOUR_KEY'
export const turnCredentialsUrl = '__TURN_CREDENTIALS_URL__';

// Option B: a TURN server with fixed credentials (for example ExpressTURN's
// free plan, or your own coturn). Fill these in to use it:
export const turnServer = {
  urls: '',        // e.g. 'turn:relay1.expressturn.com:3478'
  username: '',
  credential: '',
};
// Note: these values end up in the public page. That is normal for a free
// hobby TURN account; the worst case is someone else using your quota.
