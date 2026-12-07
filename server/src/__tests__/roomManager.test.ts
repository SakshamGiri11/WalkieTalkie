import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isValidChannelCode,
  MAX_PARTICIPANTS_PER_ROOM,
  normalizeChannelCode,
  RoomManager,
} from '../services/roomManager.js';

describe('RoomManager & Ephemeral Chat', () => {
  it('generates and normalizes WT-XXXX channel codes', () => {
    const manager = new RoomManager();
    const code = manager.generateChannelCode();
    assert.equal(isValidChannelCode(code), true);
    assert.equal(code.startsWith('WT-'), true);
    assert.equal(code.length, 7); // WT- + 4 chars (6 alphanumeric chars)

    assert.equal(normalizeChannelCode('wt-k9m2'), 'WT-K9M2');
    assert.equal(normalizeChannelCode('k9m2'), 'WT-K9M2');
    assert.equal(
      normalizeChannelCode('https://walkie.app/call/wt-8492'),
      'WT-8492',
    );
  });

  it('enforces strict 10-participant capacity cap per room', () => {
    const manager = new RoomManager();
    const room = manager.createRoom('WT-4499');

    for (let i = 1; i <= MAX_PARTICIPANTS_PER_ROOM; i++) {
      const res = manager.joinRoom(room.code, `sock-${i}`, `User ${i}`);
      assert.equal(res.ok, true);
    }

    const eleventh = manager.joinRoom(room.code, 'sock-11', 'User 11');
    assert.equal(eleventh.ok, false);
    if (!eleventh.ok) {
      assert.equal(eleventh.reason, 'ROOM_FULL');
      assert.equal(eleventh.maxParticipants, 10);
    }

    const info = manager.getRoomInfo(room.code);
    assert.equal(info.isFull, true);
    assert.equal(info.participantCount, 10);
  });

  it('keeps chat ephemeral and wipes messages when the last participant leaves', () => {
    const manager = new RoomManager();
    const code = 'WT-7721';

    manager.joinRoom(code, 'sock-a', 'Alice');
    manager.joinRoom(code, 'sock-b', 'Bob');

    const msg1 = manager.addEphemeralMessage('sock-a', 'Hey Bob!');
    const msg2 = manager.addEphemeralMessage('sock-b', 'Loud and clear!');
    assert.ok(msg1);
    assert.ok(msg2);

    const activeRoom = manager.getRoom(code);
    assert.equal(activeRoom?.messages.length, 2);

    // First user leaves; room and messages remain for remaining user
    const leave1 = manager.leaveRoom('sock-a');
    assert.equal(leave1?.roomDestroyed, false);
    assert.equal(manager.getRoom(code)?.messages.length, 2);

    // Last user leaves; room and ephemeral chat are completely destroyed
    const leave2 = manager.leaveRoom('sock-b');
    assert.equal(leave2?.roomDestroyed, true);
    assert.equal(manager.getRoom(code), undefined);
  });
});
