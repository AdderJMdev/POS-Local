import { io } from 'socket.io-client';
import { API_BASE } from './client.js';

export function connectSocket() {
  return io(API_BASE || undefined, { withCredentials: true });
}
