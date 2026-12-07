// Worker-safe storage adapter. No Node built-ins, so this module can be bundled for Cloudflare.
export function createMemoryStorage() {
  const rooms = new Map();
  const events = new Map();
  return {
    async createRoom(room) { if (rooms.has(room.id)) throw new Error('room exists'); rooms.set(room.id, structuredClone(room)); events.set(room.id, new Map()); return room; },
    async getRoom(id) { return rooms.get(id) || null; },
    async updateRoom(id, patch) { const room = rooms.get(id); if (!room) return null; Object.assign(room, patch); return room; },
    async putEvents(roomId, incoming) {
      const table = events.get(roomId); if (!table) throw new Error('room not found');
      let added = 0;
      for (const event of incoming) if (!table.has(event.id)) { table.set(event.id, structuredClone(event)); added++; }
      return { added, total: table.size };
    },
    async listEvents(roomId, after = 0) { const table = events.get(roomId); if (!table) return []; return [...table.values()].filter((e) => Number(e.seq || 0) > after); },
    async deleteSession(roomId, sid) { const table = events.get(roomId); if (!table) return 0; let n = 0; for (const [id, event] of table) if (event.sid === sid) { table.delete(id); n++; } return n; },
    async purgeExpired(now = Date.now()) { let n = 0; for (const room of rooms.values()) if (room.expiresAt && room.expiresAt <= now) { rooms.delete(room.id); events.delete(room.id); n++; } return n; },
    async close() {},
  };
}
