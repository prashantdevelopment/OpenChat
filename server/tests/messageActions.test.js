import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from "vitest";
import { createServer } from "http";
import { randomUUID } from "crypto";
import mongoose from "mongoose";
import request from "supertest";
import { io as connectClient } from "socket.io-client";
import app from "../src/app.js";
import createSocketServer from "../src/socket.js";
import Conversation from "../src/models/conversation.model.js";
import Message from "../src/models/message.model.js";
import { connectTestDb, disconnectTestDb, encrypted, readText, registerAndLogin } from "./helpers.js";

// Editing a message, "Delete for me", and pinning / archiving a chat.
// alice and bob chat, eve is an outsider.
let io, url, alice, bob, eve, chatId;
const openSockets = [];
const call = (method, user, path, body) => request(app)[method](path).set("Cookie", user.cookie).send(body);
const connectAs = (user) => new Promise((resolve, reject) => {
    const socket = connectClient(url, { extraHeaders: { cookie: user.cookie }, reconnection: false });
    openSockets.push(socket);
    socket.received = [];
    socket.onAny((event, data) => socket.received.push({ event, data }));
    socket.on("connect", () => resolve(socket));
    socket.on("connect_error", reject);
});
const settle = () => new Promise((resolve) => setTimeout(resolve, 250));
const eventsOf = (socket, name) => socket.received.filter((r) => r.event === name).map((r) => r.data);
const emit = (socket, event, data) => socket.timeout(2000).emitWithAck(event, data);
const send = async (socket, text, extra = {}) =>
    (await emit(socket, "sendMessage", { conversationId: chatId, clientId: randomUUID(), ...encrypted(text), ...extra })).message;
const edit = (socket, messageId, text) => emit(socket, "editMessage", { conversationId: chatId, messageId, ...encrypted(text) });
const hide = (socket, messageId) => emit(socket, "hideMessage", { conversationId: chatId, messageId });
const history = async (user) => (await call("get", user, `/api/conversations/${chatId}/messages`).expect(200)).body.messages;
const listed = async (user, id = chatId) => (await call("get", user, "/api/conversations").expect(200)).body.conversations.find((c) => c._id === id);
const minutesAgo = (messageId, minutes) =>
    Message.collection.updateOne({ _id: new mongoose.Types.ObjectId(messageId) }, { $set: { createdAt: new Date(Date.now() - minutes * 60 * 1000) } });

beforeAll(async () => {
    await connectTestDb();
    const httpServer = createServer(app);
    io = createSocketServer(httpServer, { presenceGraceMs: 50 });
    await new Promise((resolve) => httpServer.listen(0, resolve));
    url = `http://localhost:${httpServer.address().port}`;
    [alice, bob, eve] = await Promise.all(["alice_ma", "bob_ma", "eve_ma"].map(registerAndLogin));
});
afterAll(async () => {
    io.close();
    await disconnectTestDb();
});
beforeEach(async () => {
    await Promise.all([Conversation.deleteMany({}), Message.deleteMany({})]);
    chatId = (await call("post", alice, "/api/conversations", { otherUserId: bob.id }).expect(200)).body.conversation._id;
});
afterEach(() => openSockets.splice(0).forEach((socket) => socket.disconnect()));

describe("editing a message", () => {
    it("the new text replaces the old one everywhere, keeps its place, and isn't a new message", async () => {
        const [a, b] = [await connectAs(alice), await connectAs(bob)];
        const first = await send(a, "see you at 6");
        await settle();
        const updates = eventsOf(b, "conversationUpdated").length;
        expect(await edit(a, first._id, "see you at 7")).toEqual({ success: true });
        await settle();
        const [event] = eventsOf(b, "messageEdited");
        expect(event).toMatchObject({ conversationId: chatId, messageId: first._id });
        expect(readText(event)).toBe("see you at 7");
        expect(readText(event.lastMessage)).toBe("see you at 7");
        const [saved] = await history(bob);
        expect(readText(saved)).toBe("see you at 7");
        expect(saved.createdAt).toBe(first.createdAt);
        expect(saved.editedAt).toBeTruthy();
        expect(readText((await listed(bob)).lastMessage)).toBe("see you at 7");
        expect((await listed(bob)).unreadCount).toBe(1);
        expect(eventsOf(b, "conversationUpdated")).toHaveLength(updates);
    });

    it("an older message: the chat list keeps showing the newest", async () => {
        const a = await connectAs(alice);
        const older = await send(a, "older");
        await send(a, "newest");
        await edit(a, older._id, "older, fixed");
        expect(readText((await listed(alice)).lastMessage)).toBe("newest");
    });

    it("only my own text message, within 15 minutes, with a valid new text", async () => {
        const [a, b, e] = [await connectAs(alice), await connectAs(bob), await connectAs(eve)];
        const message = await send(a, "mine");
        expect(await edit(b, message._id, "not yours")).toMatchObject({ success: false, reason: "notYours" });
        expect((await edit(e, message._id, "outsider")).success).toBe(false);
        expect((await emit(a, "editMessage", { conversationId: chatId, messageId: message._id })).success).toBe(false);
        expect((await edit(a, message._id, "")).success).toBe(false);
        const record = await send(a, "voice call", { messageType: "call" });
        expect(await edit(a, record._id, "no")).toMatchObject({ success: false, reason: "notAllowed" });
        await minutesAgo(message._id, 16);
        expect(await edit(a, message._id, "late")).toMatchObject({ success: false, reason: "tooLate" });
        expect(readText((await history(bob))[0])).toBe("mine");
    });

    it("not a deleted one", async () => {
        const a = await connectAs(alice);
        const message = await send(a, "gone");
        await emit(a, "deleteMessage", { conversationId: chatId, messageId: message._id });
        expect((await edit(a, message._id, "back?")).success).toBe(false);
        expect((await history(bob))[0]).not.toHaveProperty("ciphertext");
    });
});

describe("delete for me", () => {
    it("gone from my history, list preview and tabs; the other person keeps it and never learns of it", async () => {
        const [a, a2, b] = [await connectAs(alice), await connectAs(alice), await connectAs(bob)];
        await send(b, "first");
        const second = await send(b, "second");
        expect(await hide(a, second._id)).toEqual({ success: true });
        await settle();
        expect((await history(alice)).map(readText)).toEqual(["first"]);
        expect(readText((await listed(alice)).lastMessage)).toBe("first");
        expect(eventsOf(a2, "messageHidden")).toHaveLength(1);
        expect((await history(bob)).map(readText)).toEqual(["first", "second"]);
        expect(readText((await listed(bob)).lastMessage)).toBe("second");
        expect(eventsOf(b, "messageHidden")).toEqual([]);
        expect(JSON.stringify(await history(bob))).not.toContain("hiddenFor");
    });

    it("outsiders and unknown messages are refused", async () => {
        const [a, e] = [await connectAs(alice), await connectAs(eve)];
        const message = await send(a, "hi");
        expect((await hide(e, message._id)).success).toBe(false);
        expect((await hide(a, "nope")).success).toBe(false);
        expect((await hide(a, new mongoose.Types.ObjectId().toString())).success).toBe(false);
    });
});

describe("pin and archive", () => {
    it("only for me, told to my other tabs; archiving takes the pin away", async () => {
        const [a, b] = [await connectAs(alice), await connectAs(bob)];
        await call("put", alice, `/api/conversations/${chatId}/pin`, { on: true }).expect(200);
        expect((await listed(alice)).pinnedAt).toBeTruthy();
        expect((await listed(bob)).pinnedAt).toBeNull();
        await call("put", alice, `/api/conversations/${chatId}/archive`, { on: true }).expect(200);
        expect(await listed(alice)).toMatchObject({ pinnedAt: null, archivedAt: expect.any(String) });
        await settle();
        expect(eventsOf(a, "chatFlagsChanged")).toHaveLength(2);
        expect(eventsOf(b, "chatFlagsChanged")).toEqual([]);
        await call("put", alice, `/api/conversations/${chatId}/archive`, { on: false }).expect(200);
        expect((await listed(alice)).archivedAt).toBeNull();
    });

    it("at most three pinned chats; outsiders and bad values are refused", async () => {
        await call("put", eve, `/api/conversations/${chatId}/pin`, { on: true }).expect(403);
        await call("put", alice, `/api/conversations/${chatId}/pin`, { on: "yes" }).expect(400);
        const others = await Promise.all(["u1_ma", "u2_ma", "u3_ma"].map(registerAndLogin));
        for (const other of others) {
            const id = (await call("post", alice, "/api/conversations", { otherUserId: other.id }).expect(200)).body.conversation._id;
            await call("put", alice, `/api/conversations/${id}/pin`, { on: true }).expect(200);
        }
        await call("put", alice, `/api/conversations/${chatId}/pin`, { on: true }).expect(400);
    });
});
