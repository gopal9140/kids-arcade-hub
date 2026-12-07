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

test('RoomManager configures 2-player Tik Tak Toe slots, requires 2 players, and supports local P2 replacement', () => {
  const rm = new RoomManager();
  const { room } = rm.createRoom({ socketId: 's1', playerName: 'Host', gameId: 'kbc' });
  const sw = rm.selectGame({ socketId: 's1', gameId: 'tiktak' });
  assert.equal(sw.ok, true);
  assert.equal(room.slots.length, 2);

  // Cannot start with only 1 player
  const check = rm.canStartGame(room);
  assert.equal(check.ok, false);

  // Add same-device local Player 2 -> start becomes allowed
  const addLocal = rm.addLocalPlayer({ socketId: 's1', name: 'Player 2', avatar: '🐼' });
  assert.equal(addLocal.ok, true);
  assert.equal(rm.canStartGame(room).ok, true);

  // If a real online player joins later, they replace the local placeholder slot cleanly
  const joinOnline = rm.joinRoom({ code: room.code, socketId: 's2', playerName: 'Diya', avatar: '🦊' });
  assert.equal(joinOnline.ok, true);
  assert.equal(room.slots[1].occupant.id, 's2');
  assert.equal(Boolean(room.slots[1].occupant.isLocal), false);

  // Symbol reservation: Host reserves O -> Diya cannot reserve O, must pick X
  const hostPickO = rm.chooseSymbol({ socketId: 's1', symbol: 'O' });
  assert.equal(hostPickO.ok, true);
  const stealO = rm.chooseSymbol({ socketId: 's2', symbol: 'O' });
  assert.equal(stealO.ok, false);
  const friendPickX = rm.chooseSymbol({ socketId: 's2', symbol: 'X' });
  assert.equal(friendPickX.ok, true);
  assert.equal(room.slots[0].occupant.symbol, 'O');
  assert.equal(room.slots[1].occupant.symbol, 'X');
});
