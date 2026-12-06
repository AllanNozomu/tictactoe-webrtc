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

// ICE servers WebRTC uses to find a path between the players.
// null = PeerJS defaults: Google STUN plus PeerJS's free public TURN relay,
// which helps players behind strict networks (corporate Wi-Fi, some mobile carriers).
// To use your own, for example:
//   [{ urls: 'stun:stun.l.google.com:19302' },
//    { urls: 'turn:turn.example.com:3478', username: 'user', credential: 'pass' }]
export const iceServers = null;
