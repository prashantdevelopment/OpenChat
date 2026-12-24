import { describe, it, expect, beforeAll, afterAll, afterEach, beforeEach } from "vitest";
import { createServer } from "http";
import { randomBytes, randomUUID } from "crypto";
import mongoose from "mongoose";
import request from "supertest";
import { io as connectClient } from "socket.io-client";
import app from "../src/app.js";
import createSocketServer from "../src/socket.js";
import Conversation from "../src/models/conversation.model.js";
import GroupInvite from "../src/models/groupInvite.model.js";
import GroupKeyEpoch from "../src/models/groupKeyEpoch.model.js";
import Message from "../src/models/message.model.js";
import { connectTestDb, disconnectTestDb, encrypted, lockedKeys, registerAndLogin } from "./helpers.js";

// Emoji reactions. 1:1: alice and bob, eve is an outsider. Group: alice, bob
// and (joining later) carol.
let io, url, alice, bob, carol, eve, chatId;
const openSockets = [];

const post = (user, path, body) => request(app).post(path).set("Cookie", user.cookie).send(body);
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
const send = async (socket, conversationId, text, extra = {}) =>
    (await emit(socket, "sendMessage", { conversationId, clientId: randomUUID(), ...encrypted(text), ...extra })).message;
// The client pads every emoji to 64 bytes before encrypting it.
const sealed = (extra = {}) => ({ ciphertext: randomBytes(80).toString("base64"), iv: randomBytes(12).toString("base64"), ...extra });
const react = (socket, conversationId, messageId, reaction) => emit(socket, "reactMessage", { conversationId, messageId, reaction });
const stored = async (messageId) => (await Message.findById(messageId)).reactions.map((r) => [String(r.user), r.ciphertext]);

beforeAll(async () => {
    await connectTestDb();
    const httpServer = createServer(app);
    io = createSocketServer(httpServer, { presenceGraceMs: 50 });
    await new Promise((resolve) => httpServer.listen(0, resolve));
    url = `http://localhost:${httpServer.address().port}`;
    [alice, bob, carol, eve] = await Promise.all(["alice_re", "bob_re", "carol_re", "eve_re"].map(registerAndLogin));
});
afterAll(async () => {
    io.close();
    await disconnectTestDb();
});
beforeEach(async () => {
    await Promise.all([Conversation.deleteMany({}), GroupInvite.deleteMany({}), GroupKeyEpoch.deleteMany({}), Message.deleteMany({})]);
    chatId = (await post(alice, "/api/conversations", { otherUserId: bob.id }).expect(200)).body.conversation._id;
});
afterEach(() => {
    openSockets.splice(0).forEach((socket) => socket.disconnect());
});

describe("reactions: 1:1", () => {
    it("bob reacts: both open chats are told, history has it; a new one replaces it and null takes it back", async () => {
        const [a, b] = [await connectAs(alice), await connectAs(bob)];
        await Promise.all([emit(a, "joinConversation", chatId), emit(b, "joinConversation", chatId)]);
        const message = await send(a, chatId, "7 baje?");
        const [first, second] = [sealed(), sealed()];

        expect(await react(b, chatId, message._id, first)).toEqual({ success: true });
        await settle();
        for (const socket of [a, b]) {
            expect(eventsOf(socket, "messageReactions").at(-1)).toMatchObject({ conversationId: chatId, messageId: message._id, reactions: [{ user: bob.id, ...first }] });
        }
        const page = await request(app).get(`/api/conversations/${chatId}/messages`).set("Cookie", alice.cookie).expect(200);
        expect(page.body.messages[0].reactions).toEqual([{ user: bob.id, ...first }]);

        await react(b, chatId, message._id, second);
        expect(await stored(message._id)).toEqual([[bob.id, second.ciphertext]]);
        expect(await react(b, chatId, message._id, null)).toEqual({ success: true });
        expect(await stored(message._id)).toEqual([]);
    });

    it("both reacting at the same moment: neither is lost, and it isn't a new message (no unread, no preview change)", async () => {
        const [a, b] = [await connectAs(alice), await connectAs(bob)];
        const message = await send(a, chatId, "hi");
        await settle();
        const updates = eventsOf(b, "conversationUpdated").length;
        await Promise.all([react(a, chatId, message._id, sealed()), react(b, chatId, message._id, sealed())]);
        await settle();
        expect((await stored(message._id)).map(([user]) => user).sort()).toEqual([alice.id, bob.id].sort());
        expect(eventsOf(b, "conversationUpdated")).toHaveLength(updates);
    });

    it("outsiders, wrong sizes, unknown messages and messages of another chat are refused", async () => {
        const [a, e] = [await connectAs(alice), await connectAs(eve)];
        const message = await send(a, chatId, "private");
        expect((await react(e, chatId, message._id, sealed())).success).toBe(false);
        expect((await react(e, chatId, message._id, null)).success).toBe(false);
        for (const bad of [undefined, {}, sealed({ iv: "AAAA" }), sealed({ ciphertext: randomBytes(20).toString("base64") }), sealed({ ciphertext: { $ne: 1 } })]) {
            expect((await react(a, chatId, message._id, bad)).success).toBe(false);
        }
        expect((await react(a, chatId, "nope", sealed())).success).toBe(false);
        expect((await react(a, chatId, new mongoose.Types.ObjectId().toString(), sealed())).success).toBe(false);
        const other = (await post(alice, "/api/conversations", { otherUserId: carol.id }).expect(200)).body.conversation._id;
        expect((await react(a, other, message._id, sealed())).success).toBe(false);
        expect((await Message.findById(message._id)).reactions ?? []).toHaveLength(0);
    });

    it("no reactions across a block, in either direction", async () => {
        const [a, b] = [await connectAs(alice), await connectAs(bob)];
        const message = await send(a, chatId, "hi");
        await request(app).put(`/api/blocks/${bob.id}`).set("Cookie", alice.cookie).expect(200);
        expect((await react(a, chatId, message._id, sealed())).success).toBe(false);
        expect((await react(b, chatId, message._id, sealed())).success).toBe(false);
        await request(app).delete(`/api/blocks/${bob.id}`).set("Cookie", alice.cookie).expect(200);
    });
});

describe("reactions: groups", () => {
    it("members react with the group's current key; not to system lines, nor to what was written before they joined", async () => {
        // Only people you already chat with can be invited.
        const a = await connectAs(alice);
        const withCarol = (await post(alice, "/api/conversations", { otherUserId: carol.id }).expect(200)).body.conversation._id;
        await Promise.all([send(a, chatId, "hi"), send(a, withCarol, "hi")]);
        const groupId = new mongoose.Types.ObjectId().toString();
        await post(alice, "/api/groups", { groupId, name: "Goa trip", userIds: [bob.id, carol.id], keys: lockedKeys([alice.id, bob.id, carol.id]) }).expect(201);
        const accept = async (user) => {
            const [invite] = (await request(app).get("/api/group-invites").set("Cookie", user.cookie).expect(200)).body.invites;
            await post(user, `/api/group-invites/${invite._id}/accept`).expect(200);
        };
        await accept(bob);
        const [b, c] = [await connectAs(bob), await connectAs(carol)];
        const early = await send(a, groupId, "before carol", { epoch: 1 });
        expect((await react(c, groupId, early._id, sealed({ epoch: 1 }))).success).toBe(false); // not a member yet
        await accept(carol);
        expect((await react(c, groupId, early._id, sealed({ epoch: 1 }))).success).toBe(false); // from before she joined
        expect((await react(b, groupId, early._id, sealed({ epoch: 1 }))).success).toBe(true);
        expect(await react(b, groupId, early._id, sealed({ epoch: 9 }))).toMatchObject({ success: false, reason: "epoch" });
        const line = await Message.findOne({ conversationId: groupId, messageType: "system" });
        expect((await react(a, groupId, line._id.toString(), sealed({ epoch: 1 }))).success).toBe(false);
    });
});
