import { describe, expect, it } from 'vitest';
import { roomAddress } from '../../src/app/roomAddress';

const SAFE = { protocol: 'https:', host: 'game.example' };
const LOCAL = { protocol: 'http:', host: 'localhost:5173' };

describe('the address of the rooms', () => {
  it('is the server that the page came from', () => {
    expect(roomAddress(undefined, LOCAL)).toBe('ws://localhost:5173/room');
    expect(roomAddress('', SAFE)).toBe('wss://game.example/room');
  });

  it('is another server where the build names one, however it is written', () => {
    for (const given of [
      'https://rooms.example',
      'https://rooms.example/',
      'wss://rooms.example',
      ' rooms.example ',
    ])
      expect(roomAddress(given, LOCAL)).toBe('wss://rooms.example/room');
    expect(roomAddress('http://localhost:8080', LOCAL)).toBe('ws://localhost:8080/room');
  });

  it('is the own server where what the build names is no address', () => {
    expect(roomAddress('https://', SAFE)).toBe('wss://game.example/room');
  });
});
