// Connection between host and guest, using PeerJS (WebRTC data channel).
// The PeerJS server only introduces the two browsers; moves then travel
// directly between them (or through a TURN relay when a network requires it).
import { ID_PREFIX, peerServer, iceServers, turnCredentialsUrl, turnServer } from './config.js';

const Peer = window.Peer; // loaded by the <script> tag in index.html
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I look-alikes
export const CODE_LENGTH = 6;
const CONNECT_TIMEOUT_MS = 30000;

export function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export function normalizeCode(text) {
  return String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}

let turnCache = null;
const TURN_URL = turnCredentialsUrl.startsWith('https://') ? turnCredentialsUrl : ''; // ignore the placeholder
async function fetchTurnServers() {
  if (!TURN_URL) return [];
  if (turnCache && turnCache.expires > Date.now()) return turnCache.servers;
  try {
    const res = await fetch(TURN_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const servers = await res.json();
    turnCache = { servers, expires: Date.now() + 10 * 60 * 1000 };
    return servers;
  } catch (err) {
    console.warn('Could not get TURN credentials; continuing without a relay.', err);
    return [];
  }
}

async function peerOptions() {
  const servers = [...iceServers, ...(await fetchTurnServers())];
  if (turnServer && turnServer.urls) servers.push(turnServer);
  return { ...(peerServer || {}), config: { iceServers: servers } };
}

export function hasTurn() {
  return Boolean(TURN_URL || (turnServer && turnServer.urls));
}

function friendlyError(err) {
  switch (err && err.type) {
    case 'browser-incompatible': return new Error('This browser does not support WebRTC. Try a recent Chrome, Firefox, Safari or Edge.');
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed': return new Error('Could not reach the game server. Check your internet connection and try again.');
    case 'webrtc':
    case 'negotiation-failed':
      return new Error(hasTurn()
        ? 'The connection to the other player failed. Try again, or try another network.'
        : 'Could not connect directly to the other player (common on mobile data or strict Wi-Fi). ' +
          'The site owner needs to add a TURN relay in js/config.js.');
    default: return err instanceof Error ? err : new Error(String(err));
  }
}

// Wraps a PeerJS DataConnection with JSON messages and one close callback.
function wrap(peer, dc) {
  let closed = false;
  const conn = {
    onmessage: () => {},
    onclose: () => {},
    send(msg) { if (dc.open) dc.send(msg); },
    close() {
      closed = true;
      try { dc.close(); } catch {}
      try { peer.destroy(); } catch {}
    },
  };
  const lost = () => {
    if (closed) return;
    closed = true;
    try { peer.destroy(); } catch {}
    conn.onclose();
  };
  dc.on('data', (msg) => conn.onmessage(msg));
  dc.on('close', lost);
  dc.on('error', lost);
  // PeerJS can be slow to notice a vanished peer: also watch the raw connection.
  const pc = dc.peerConnection;
  if (pc) {
    pc.addEventListener('connectionstatechange', () => {
      if (['failed', 'closed'].includes(pc.connectionState)) lost();
    });
    pc.addEventListener('iceconnectionstatechange', () => {
      if (pc.iceConnectionState === 'failed') lost();
    });
  }
  return conn;
}

function whenOpen(dc) {
  return new Promise((resolve, reject) => {
    if (dc.open) return resolve();
    const timer = setTimeout(() => reject(new Error(
      hasTurn()
        ? 'Could not connect to the other player. Try again, or try another network.'
        : 'Could not connect directly to the other player (common on mobile data or strict Wi-Fi). ' +
          'The site owner needs to add a TURN relay in js/config.js.')),
      CONNECT_TIMEOUT_MS);
    dc.on('open', () => { clearTimeout(timer); resolve(); });
    dc.on('error', (err) => { clearTimeout(timer); reject(friendlyError(err)); });
  });
}

// Register a peer with the given code; rejects with type 'unavailable-id' if taken.
async function openPeer(id) {
  const options = await peerOptions();
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id, options) : new Peer(options);
    const onError = (err) => { peer.destroy(); reject(err); };
    peer.once('error', onError);
    peer.once('open', () => { peer.off('error', onError); resolve(peer); });
  });
}

/**
 * Host a room. Resolves with { code, connected, cancel } once the code is registered.
 * `connected` resolves with a connection when a guest joins.
 */
export async function hostGame() {
  if (!Peer) throw new Error('Could not load PeerJS. Check your internet connection and reload the page.');
  let peer, code;
  for (let attempt = 0; ; attempt++) {
    code = randomCode();
    try { peer = await openPeer(ID_PREFIX + code); break; } catch (err) {
      if (err.type !== 'unavailable-id' || attempt > 5) throw friendlyError(err);
    }
  }

  let cancelled = false;
  const connected = new Promise((resolve, reject) => {
    let taken = false;
    let done = false;
    peer.on('connection', async (dc) => {
      if (taken) { dc.on('open', () => dc.close()); return; } // room is full
      taken = true;
      try {
        await whenOpen(dc);
        // Free the code on the server: nobody else can join this room now.
        // The direct connection to the guest stays open.
        done = true;
        peer.disconnect();
        resolve(wrap(peer, dc));
      } catch (err) {
        taken = false; // let someone else try
        if (!cancelled) console.warn('Guest failed to connect', err);
      }
    });
    peer.on('error', (err) => {
      // Once a guest is connected, signaling errors no longer matter.
      if (cancelled || done) return;
      peer.destroy();
      reject(friendlyError(err));
    });
  });

  return {
    code,
    connected,
    cancel() { cancelled = true; peer.destroy(); },
  };
}

/** Join a room by code. Resolves with a connection once it is open. */
export async function joinGame(code) {
  if (!Peer) throw new Error('Could not load PeerJS. Check your internet connection and reload the page.');
  const peer = await openPeer(null).catch((err) => { throw friendlyError(err); });
  try {
    const dc = peer.connect(ID_PREFIX + code, { reliable: true, serialization: 'json' });
    await Promise.race([
      whenOpen(dc),
      new Promise((_, reject) => peer.on('error', (err) => reject(
        err.type === 'peer-unavailable'
          ? new Error(`No game found with code ${code}. Check the code, or ask the host for a new one.`)
          : friendlyError(err)))),
    ]);
    peer.disconnect(); // keep the direct connection, leave the signaling server
    return wrap(peer, dc);
  } catch (err) {
    peer.destroy();
    throw err;
  }
}
