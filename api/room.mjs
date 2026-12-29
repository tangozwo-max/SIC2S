/* The meeting point of two players. It only passes on the connection data (WebRTC offer and answer) once; after that the two browsers talk to each other directly.
   Everything lies in the Vercel Runtime Cache of one region (vercel.json) and disappears by itself. No database, no accounts, no keys. */
import { getCache } from "@vercel/functions";
import { randomBytes, randomInt } from "node:crypto";
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ", ROOM = 4 * 3600, SIGNAL = 90, MAX = 20000; // seconds, characters
const HEAD = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Cache-Control": "no-store" };
const out = (o, status = 200) => Response.json(o, { status, headers: HEAD });
const isCode = c => typeof c === "string" && /^[A-Z]{5}$/.test(c), isId = c => typeof c === "string" && /^[a-z0-9]{8,40}$/.test(c), isSdp = s => typeof s === "string" && s.length > 20 && s.length < MAX;
export function OPTIONS() { return new Response(null, { status: 204, headers: HEAD }); }
export async function POST(req) {
  let q; try { const t = await req.text(); if (t.length > MAX + 2000) return out({ error: "too long" }, 413); q = JSON.parse(t); } catch { return out({ error: "bad request" }, 400); }
  if (!q || typeof q !== "object") return out({ error: "bad request" }, 400);
  const c = getCache({ namespace: "sic2s" }), room = async () => isCode(q.code) ? await c.get("r" + q.code) : null;
  if (q.op === "open") { // the host opens a room, or his old one again if the cache has forgotten it
    if (isCode(q.code) && isId(q.key)) { const r = await room(); if (r && r.key !== q.key) return out({ error: "taken" }, 409); await c.set("r" + q.code, { key: q.key }, { ttl: ROOM }); return out({ code: q.code, key: q.key }); }
    for (let i = 0; i < 6; i++) { const code = Array.from({ length: 5 }, () => ABC[randomInt(ABC.length)]).join(""); if (await c.get("r" + code)) continue; const key = randomBytes(16).toString("hex"); await c.set("r" + code, { key }, { ttl: ROOM }); return out({ code, key }); }
    return out({ error: "busy" }, 503);
  }
  const r = await room(); if (!r) return out({ error: "no room" }, 404);
  if (q.op === "offer") { if (!isId(q.id) || !isSdp(q.sdp)) return out({ error: "bad request" }, 400); await c.set("o" + q.code, { id: q.id, sdp: q.sdp }, { ttl: SIGNAL }); return out({ ok: 1 }); } // guest
  if (q.op === "wait") { if (!isId(q.id)) return out({ error: "bad request" }, 400); const a = await c.get("a" + q.code + q.id); return out(a ? { sdp: a.sdp } : {}); } // guest
  if (q.key !== r.key) return out({ error: "not your room" }, 403);
  if (q.op === "poll") { const o = await c.get("o" + q.code); return out(o ? { id: o.id, sdp: o.sdp } : {}); } // host
  if (q.op === "answer") { if (!isId(q.id) || !isSdp(q.sdp)) return out({ error: "bad request" }, 400); await c.set("a" + q.code + q.id, { sdp: q.sdp }, { ttl: SIGNAL }); return out({ ok: 1 }); } // host
  if (q.op === "close") { await c.delete("r" + q.code); await c.delete("o" + q.code); return out({ ok: 1 }); }
  return out({ error: "bad request" }, 400);
}
