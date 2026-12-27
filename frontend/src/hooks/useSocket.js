
import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

let globalSocket = null;

export function getSocket() {
  if (!globalSocket) {
    const socketOrigin = import.meta.env.PROD
      ? 'https://transferx-backend.vercel.app'
      : window.location.origin;

    globalSocket = io(socketOrigin, {
      path: '/socket.io',
      transports: ['websocket'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });
  }
  return globalSocket;
}

export function useSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef(getSocket());

  useEffect(() => {
    const socket = socketRef.current;

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    if (socket.connected) handleConnect();

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
    };
  }, []);

  return {
    socket: socketRef.current,
    isConnected,
  };
}
