import { DurableObject } from "cloudflare:workers";

// Kamercodes: 4 letters, zonder I en O (verwarring met 1 en 0).
const CODE = "[A-HJ-NP-Za-hj-np-z]{4}";
const WS_PATH = new RegExp(`^/ws/(${CODE})$`);
const PHONE_PATH = new RegExp(`^/(${CODE})/?$`);

const KINDS = new Set([
  "log", "oak", "beech", "birch", "pine", "ash", "cherry", "pallet", "sticks", "cone", "bat", "tire", "bag", "plastic", "paint", "asbestos", "tree",
  "can", "gas", "dynamite", "rocket", "flour", "water", "roll", "ice", "corn", "gift", "mallow", "sausage", "flute", "chestnut",
]);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0));
// Naam van een speler: hoogstens 16 tekens, geen stuurtekens of HTML-haakjes.
const cleanName = (v) => String(v || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 16);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // WebSocket naar de kamer (één Durable Object per kamercode)
    const ws = url.pathname.match(WS_PATH);
    if (ws) {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Verwacht een WebSocket", { status: 426 });
      }
      const room = env.ROOMS.get(env.ROOMS.idFromName(ws[1].toUpperCase()));
      return room.fetch(request);
    }

    // /ABCD → telefoonpagina voor kamer ABCD; /join → telefoonpagina zonder code
    if (PHONE_PATH.test(url.pathname) || url.pathname === "/join") {
      return env.ASSETS.fetch(new Request(new URL("/phone", url), request));
    }

    return env.ASSETS.fetch(request);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // Keepalive zonder het object wakker te maken
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  async fetch(request) {
    const role = new URL(request.url).searchParams.get("role") === "tv" ? "tv" : "phone";
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [role]);
    // de naam komt daarna via een bericht, niet in de URL
    // pid: korte id per telefoon, zodat de tv weet wiens stok eruit moet bij 'pull'
    server.serializeAttachment(role === "tv" ? { level: 0.5 } : { last: 0, name: "", pid: crypto.randomUUID().slice(0, 8) });

    // Nieuwe telefoon krijgt meteen de huidige vuurstand
    if (role === "phone") {
      const tv = this.ctx.getWebSockets("tv")[0];
      const att = tv?.deserializeAttachment() || {};
      if (tv) this.send(server, { t: "fire", level: att.level ?? 0.5, zoom: att.zoom || 0 });
    }
    this.broadcastStatus();
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, message) {
    if (typeof message !== "string" || message.length > 500) return;
    let msg;
    try { msg = JSON.parse(message); } catch { return; }
    const role = this.ctx.getTags(ws)[0];

    if (role === "phone" && msg.t === "blow") {
      // blazen in de microfoon: hoogstens ~12 keer per seconde doorsturen
      const att = ws.deserializeAttachment() || {};
      const now = Date.now();
      if (now - (att.lastBlow || 0) < 80) return;
      ws.serializeAttachment({ ...att, lastBlow: now });
      const out = { t: "blow", s: clamp(msg.s, 0, 1), name: att.name || "" };
      for (const tv of this.ctx.getWebSockets("tv")) this.send(tv, out);
    } else if (role === "phone" && msg.t === "name") {
      const att = ws.deserializeAttachment() || {};
      ws.serializeAttachment({ ...att, name: cleanName(msg.name) });
      this.broadcastStatus();
    } else if (role === "phone" && msg.t === "throw" && KINDS.has(msg.kind)) {
      // Kleine rem tegen spammen
      const att = ws.deserializeAttachment() || {};
      const now = Date.now();
      if (now - (att.last || 0) < 250) return;
      ws.serializeAttachment({ ...att, last: now });

      const out = {
        t: "throw",
        kind: msg.kind,
        aim: clamp(msg.aim, -1, 1),
        power: clamp(msg.power, 0, 1),
        spin: clamp(msg.spin, -1, 1),
        name: att.name || "",
        pid: att.pid || "",
      };
      for (const tv of this.ctx.getWebSockets("tv")) this.send(tv, out);
    } else if (role === "phone" && msg.t === "pull") {
      // marshmallow of worstje uit het vuur halen
      const att = ws.deserializeAttachment() || {};
      const now = Date.now();
      if (now - (att.lastPull || 0) < 250) return;
      ws.serializeAttachment({ ...att, lastPull: now });
      const out = { t: "pull", pid: att.pid || "", name: att.name || "" };
      for (const tv of this.ctx.getWebSockets("tv")) this.send(tv, out);
    } else if (role === "phone" && msg.t === "zoom") {
      // in- of uitzoomen op het vuur
      const att = ws.deserializeAttachment() || {};
      const now = Date.now();
      if (now - (att.lastZoom || 0) < 250) return;
      ws.serializeAttachment({ ...att, lastZoom: now });
      for (const tv of this.ctx.getWebSockets("tv")) this.send(tv, { t: "zoom", on: msg.on ? 1 : 0 });
    } else if (role === "tv" && msg.t === "fire") {
      const level = clamp(msg.level, 0, 1), zoom = msg.zoom ? 1 : 0;
      ws.serializeAttachment({ level, zoom });
      for (const phone of this.ctx.getWebSockets("phone")) this.send(phone, { t: "fire", level, zoom });
    }
  }

  webSocketClose(ws, code) {
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, "bye"); } catch {}
    this.broadcastStatus(ws);
  }

  webSocketError(ws) {
    this.broadcastStatus(ws);
  }

  broadcastStatus(leaving) {
    const all = this.ctx.getWebSockets().filter((s) => s !== leaving);
    const count = (tag) => all.filter((s) => this.ctx.getTags(s)[0] === tag).length;
    const names = all
      .filter((s) => this.ctx.getTags(s)[0] === "phone")
      .map((s) => (s.deserializeAttachment() || {}).name || "")
      .slice(0, 12);
    const status = { t: "status", tvs: count("tv"), phones: count("phone"), names };
    for (const s of all) this.send(s, status);
  }

  send(ws, msg) {
    try { ws.send(JSON.stringify(msg)); } catch {}
  }
}
