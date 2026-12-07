const { getGameMeta } = require('../games/registry');

const BOT_PROFILES = [
  { name: 'Robo-Leo', avatar: '🤖' },
  { name: 'Cyber-Panda', avatar: '🐼' },
  { name: 'Byte-Fox', avatar: '🦊' },
  { name: 'Astro-Frog', avatar: '🐸' },
  { name: 'Spark-Tiger', avatar: '🐯' },
  { name: 'Pixel-Koala', avatar: '🐨' },
];

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(existingRooms) {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existingRooms.has(code)) return code;
  }
  return `R${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function createSlotArray(maxPlayers) {
  return Array.from({ length: maxPlayers }, (_, index) => ({
    slotIndex: index,
    occupant: null,
  }));
}

class RoomManager {
  constructor() {
    this.rooms = new Map();
    this.socketToRoom = new Map();
  }

  createRoom({ socketId, playerName, avatar = '🦁', gameId = 'kbc' }) {
    const gameMeta = getGameMeta(gameId) || getGameMeta('kbc');
    const code = generateRoomCode(this.rooms);
    const cleanName = String(playerName || 'Player 1').trim().slice(0, 18) || 'Player 1';

    const slots = createSlotArray(gameMeta.maxPlayers);
    slots[0].occupant = {
      id: socketId,
      name: cleanName,
      avatar,
      isBot: false,
      isHost: true,
      connected: true,
      score: 0,
    };

    const room = {
      code,
      hostId: socketId,
      selectedGameId: gameMeta.id,
      gameSettings: { ...gameMeta.defaultSettings },
      status: 'lobby', // 'lobby' | 'playing' | 'finished'
      slots,
      activeEngine: null,
      createdAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(socketId, code);
    return { ok: true, room };
  }

  joinRoom({ code, socketId, playerName, avatar = '🐼' }) {
    const normalizedCode = String(code || '').trim().toUpperCase();
    const room = this.rooms.get(normalizedCode);
    if (!room) {
      return { ok: false, error: 'Room not found! Double-check the 4-letter code.' };
    }
    if (room.status === 'playing') {
      return { ok: false, error: 'Game already in progress! Wait for the round to finish.' };
    }

    const cleanName = String(playerName || 'Friend').trim().slice(0, 18) || 'Friend';

    // Prefer first empty slot; if none empty, replace the last AI bot slot so real kids can join
    let targetSlot = room.slots.find((s) => s.occupant === null);
    if (!targetSlot) {
      const botSlots = room.slots.filter((s) => s.occupant && s.occupant.isBot);
      if (botSlots.length > 0) {
        targetSlot = botSlots[botSlots.length - 1];
      }
    }

    if (!targetSlot) {
      return { ok: false, error: 'All slots in this room are full of players!' };
    }

    targetSlot.occupant = {
      id: socketId,
      name: cleanName,
      avatar,
      isBot: false,
      isHost: false,
      connected: true,
      score: 0,
    };

    this.socketToRoom.set(socketId, normalizedCode);
    return { ok: true, room };
  }

  getRoom(code) {
    return this.rooms.get(String(code || '').toUpperCase()) || null;
  }

  getRoomBySocket(socketId) {
    const code = this.socketToRoom.get(socketId);
    if (!code) return null;
    return this.rooms.get(code) || null;
  }

  selectGame({ socketId, gameId }) {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== socketId) return { ok: false, error: 'Only the host can change the game.' };
    if (room.status === 'playing') return { ok: false, error: 'Cannot switch games mid-match.' };

    const gameMeta = getGameMeta(gameId);
    if (!gameMeta) return { ok: false, error: 'Unknown game selected.' };

    const currentHumans = room.slots
      .map((s) => s.occupant)
      .filter((o) => o && !o.isBot);

    if (currentHumans.length > gameMeta.maxPlayers) {
      return {
        ok: false,
        error: `${gameMeta.title} allows up to ${gameMeta.maxPlayers} players, and there are ${currentHumans.length} friends in the room.`,
      };
    }

    const currentBots = room.slots
      .map((s) => s.occupant)
      .filter((o) => o && o.isBot);

    const newSlots = createSlotArray(gameMeta.maxPlayers);
    let idx = 0;
    for (const human of currentHumans) {
      newSlots[idx].occupant = { ...human, score: 0 };
      idx++;
    }
    for (const bot of currentBots) {
      if (idx >= gameMeta.maxPlayers) break;
      newSlots[idx].occupant = { ...bot, score: 0 };
      idx++;
    }

    room.selectedGameId = gameMeta.id;
    room.gameSettings = { ...gameMeta.defaultSettings };
    room.slots = newSlots;
    room.status = 'lobby';
    return { ok: true, room };
  }

  updateSettings({ socketId, settings }) {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== socketId) return { ok: false, error: 'Only the host can change settings.' };
    if (room.status === 'playing') return { ok: false, error: 'Cannot change settings mid-game.' };

    room.gameSettings = {
      ...room.gameSettings,
      ...settings,
    };
    return { ok: true, room };
  }

  addBot({ socketId, slotIndex = null, difficulty = 'medium' }) {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== socketId) return { ok: false, error: 'Only the host can add AI bots.' };
    if (room.status === 'playing') return { ok: false, error: 'Cannot modify slots during a game.' };

    let slot = null;
    if (slotIndex !== null && slotIndex >= 0 && slotIndex < room.slots.length) {
      if (room.slots[slotIndex].occupant === null) {
        slot = room.slots[slotIndex];
      }
    }
    if (!slot) {
      slot = room.slots.find((s) => s.occupant === null);
    }
    if (!slot) {
      return { ok: false, error: 'All slots are already filled!' };
    }

    const usedNames = new Set(room.slots.map((s) => s.occupant?.name).filter(Boolean));
    const profile =
      BOT_PROFILES.find((p) => !usedNames.has(p.name)) ||
      BOT_PROFILES[slot.slotIndex % BOT_PROFILES.length];

    const safeDifficulty = ['easy', 'medium', 'smart'].includes(difficulty) ? difficulty : 'medium';

    slot.occupant = {
      id: `bot_${room.code}_${slot.slotIndex}_${Date.now().toString(36)}`,
      name: profile.name,
      avatar: profile.avatar,
      isBot: true,
      botDifficulty: safeDifficulty,
      isHost: false,
      connected: true,
      score: 0,
    };

    return { ok: true, room };
  }

  fillEmptySlotsWithBots({ socketId, difficulty = 'medium' }) {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== socketId) return { ok: false, error: 'Only the host can fill slots with AI.' };

    for (const slot of room.slots) {
      if (slot.occupant === null) {
        this.addBot({ socketId, slotIndex: slot.slotIndex, difficulty });
      }
    }
    return { ok: true, room };
  }

  removeSlotOccupant({ socketId, slotIndex }) {
    const room = this.getRoomBySocket(socketId);
    if (!room) return { ok: false, error: 'Room not found.' };
    if (room.hostId !== socketId) return { ok: false, error: 'Only the host can remove players/bots.' };
    if (room.status === 'playing') return { ok: false, error: 'Cannot modify slots mid-game.' };

    const slot = room.slots[slotIndex];
    if (!slot || !slot.occupant) return { ok: false, error: 'Slot is already empty.' };
    if (slot.occupant.id === room.hostId) return { ok: false, error: 'Host cannot remove themselves.' };

    const removed = slot.occupant;
    slot.occupant = null;
    if (!removed.isBot) {
      this.socketToRoom.delete(removed.id);
    }

    return { ok: true, room, removedPlayerId: removed.isBot ? null : removed.id };
  }

  canStartGame(room) {
    const gameMeta = getGameMeta(room.selectedGameId);
    if (!gameMeta) return { ok: false, reason: 'No game selected.' };
    if (!gameMeta.implemented) {
      return { ok: false, reason: `${gameMeta.title} will be added in the next branch!` };
    }
    const occupiedCount = room.slots.filter((s) => s.occupant !== null).length;
    if (occupiedCount < gameMeta.minPlayers) {
      return {
        ok: false,
        reason: `Need at least ${gameMeta.minPlayers} player(s) to start ${gameMeta.title}.`,
      };
    }
    return { ok: true };
  }

  getParticipants(room) {
    return room.slots.filter((s) => s.occupant !== null).map((s) => s.occupant);
  }

  removeSocket(socketId) {
    const code = this.socketToRoom.get(socketId);
    if (!code) return null;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(code);
    if (!room) return null;

    const slot = room.slots.find((s) => s.occupant && s.occupant.id === socketId);
    if (slot) {
      slot.occupant = null;
    }

    const remainingHumans = room.slots.filter((s) => s.occupant && !s.occupant.isBot);
    if (remainingHumans.length === 0) {
      if (room.activeEngine && typeof room.activeEngine.destroy === 'function') {
        room.activeEngine.destroy();
      }
      this.rooms.delete(code);
      return { deletedRoomCode: code, room: null };
    }

    // Reassign host if the host disconnected
    if (room.hostId === socketId) {
      const nextHost = remainingHumans[0].occupant;
      nextHost.isHost = true;
      room.hostId = nextHost.id;
    }

    return { deletedRoomCode: null, room };
  }

  serializeRoom(room) {
    const gameMeta = getGameMeta(room.selectedGameId);
    const startCheck = this.canStartGame(room);
    return {
      code: room.code,
      hostId: room.hostId,
      selectedGameId: room.selectedGameId,
      gameMeta,
      gameSettings: room.gameSettings,
      status: room.status,
      slots: room.slots.map((s) => ({
        slotIndex: s.slotIndex,
        occupant: s.occupant ? { ...s.occupant } : null,
      })),
      canStart: startCheck.ok,
      startReason: startCheck.reason || null,
    };
  }
}

module.exports = {
  RoomManager,
  BOT_PROFILES,
};
