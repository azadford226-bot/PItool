import { Server as SocketIOServer } from 'socket.io';
import { createLogger } from '../utils/logger';
import jwt from 'jsonwebtoken';

const logger = createLogger('SocketService');

interface SocketUser {
  userId: string;
  tenantId: string;
  email: string;
  roles: string[];
}

interface SocketData {
  user: SocketUser;
  room?: string;
}

export function initializeSocketIO(io: SocketIOServer) {
  // Authentication middleware for Socket.IO
  io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const secret = process.env.JWT_SECRET;
      if (!secret) {
        throw new Error('JWT_SECRET not configured');
      }

      const decoded = jwt.verify(token, secret) as any;
      (socket as any).data = {
        user: {
          userId: decoded.userId,
          tenantId: decoded.tenantId,
          email: decoded.email,
          roles: decoded.roles || [],
        },
      } as SocketData;

      next();
    } catch (error) {
      logger.error('Socket authentication failed', error);
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const data = (socket as any).data as SocketData;
    const { user } = data;

    logger.info(`User connected: ${user.email} (tenant: ${user.tenantId})`);

    // Join tenant room for broadcast
    socket.join(`tenant:${user.tenantId}`);

    // Join PI planning room if specified
    socket.on('join:pi', (piId: string) => {
      const room = `pi:${user.tenantId}:${piId}`;
      socket.join(room);
      socket.data.room = room;
      logger.info(`User ${user.email} joined PI room: ${piId}`);
      
      // Notify others in the room
      socket.to(room).emit('user:joined', {
        userId: user.userId,
        email: user.email,
        timestamp: new Date().toISOString(),
      });
    });

    // Leave PI planning room
    socket.on('leave:pi', (piId: string) => {
      const room = `pi:${user.tenantId}:${piId}`;
      socket.leave(room);
      socket.data.room = undefined;
      logger.info(`User ${user.email} left PI room: ${piId}`);
    });

    // Real-time plan updates
    socket.on('plan:update', (data: { piId: string; update: any }) => {
      const room = `pi:${user.tenantId}:${data.piId}`;
      socket.to(room).emit('plan:updated', {
        ...data.update,
        updatedBy: user.userId,
        updatedAt: new Date().toISOString(),
      });
    });

    // Presence updates
    socket.on('presence:update', (data: { status: string; location?: string }) => {
      const room = socket.data.room;
      if (room) {
        socket.to(room).emit('presence:changed', {
          userId: user.userId,
          email: user.email,
          status: data.status,
          location: data.location,
          timestamp: new Date().toISOString(),
        });
      }
    });

    // Disconnect
    socket.on('disconnect', () => {
      logger.info(`User disconnected: ${user.email}`);
      const room = socket.data.room;
      if (room) {
        socket.to(room).emit('user:left', {
          userId: user.userId,
          email: user.email,
          timestamp: new Date().toISOString(),
        });
      }
    });
  });

  logger.info('Socket.IO initialized');
}

