const DEFAULT_ICE_SERVERS = [
  {
    urls: [
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
      'stun:stun2.l.google.com:19302',
      'stun:stun3.l.google.com:19302',
      'stun:stun4.l.google.com:19302',
    ],
  },
  {
    urls: 'stun:global.stun.twilio.com:3478',
  },
];

export function getStoredIceServers() {
  return DEFAULT_ICE_SERVERS;
}
