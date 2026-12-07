const test = require('node:test');
const assert = require('node:assert/strict');
const { RoomManager } = require('../src/rooms/roomManager');

test('RoomManager supports single-player KBC and slot-based multiplayer with AI bots', () => {
  const rm = new RoomManager();

  // Create room with host
  const { ok, room } = rm.createRoom({
    socketId: 'sock_host',
    playerName: 'Aarav',
    avatar: '🦁',
    gameId: 'kbc',
  });
  assert.equal(ok, true);
  assert.equal(room.slots.length, 6);
  assert.equal(room.slots[0].occupant.name, 'Aarav');
  assert.equal(rm.canStartGame(room).ok, true, 'KBC should allow single-player start');

  // Fill empty slots with AI bots
  rm.fillEmptySlotsWithBots({ socketId: 'sock_host', difficulty: 'smart' });
  assert.equal(
    room.slots.every((s) => s.occupant !== null),
    true,
    'All 6 slots should be occupied after filling with bots'
  );

  // Real friend joins: should replace last AI bot slot automatically
  const joinRes = rm.joinRoom({
    code: room.code,
    socketId: 'sock_friend',
    playerName: 'Diya',
    avatar: '🐼',
  });
  assert.equal(joinRes.ok, true);
  const diyaSlot = room.slots.find((s) => s.occupant && s.occupant.id === 'sock_friend');
  assert.ok(diyaSlot);
  assert.equal(diyaSlot.occupant.isBot, false);

  // Host leaves -> Diya becomes host
  const leaveRes = rm.removeSocket('sock_host');
  assert.equal(leaveRes.deletedRoomCode, null);
  assert.equal(room.hostId, 'sock_friend');
});

test('RoomManager blocks selecting unimplemented games from starting', () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 's1', playerName: 'Host', gameId: 'kbc' });
  const sw = rm.selectGame({ socketId: 's1', gameId: 'chor_sipahi' });
  assert.equal(sw.ok, true);
  assert.equal(room.slots.length, 4);
  const check = rm.canStartGame(room);
  assert.equal(check.ok, false);
});
