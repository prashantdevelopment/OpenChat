import mongoose from "mongoose";
import Message from "../models/message.model.js";
import AppError from "../utils/AppError.js";
import { base64Length, isBase64 } from "../utils/base64.js";
import Conversation from "../models/conversation.model.js";
import { getChatForMember, newestFor, otherParticipant, toPreview } from "./conversation.service.js";
import { latestEpoch, needsNewKey } from "./groupKeys.service.js";
import { assertNotBlocked } from "./block.service.js";
import { getAttachableUpload, removeUpload } from "./upload.service.js";

// Messages are end-to-end encrypted, so the server cannot see the text. It can
// only check sizes: AES-GCM output = UTF-8 text + a 16-byte tag, and the
// client allows at most 2000 characters (up to 4 bytes each in UTF-8).
const AES_GCM_TAG_BYTES = 16;
const MAX_TEXT_LENGTH = 2000;
const MAX_CIPHERTEXT_BYTES = MAX_TEXT_LENGTH * 4 + AES_GCM_TAG_BYTES;
const IV_BYTES = 12;
// Messages with a file also carry its key and details (name, type, size) in
// their ciphertext.
const ATTACHMENT_DETAILS_BYTES = 2048;
const SUPPORTED_TYPES = ["text", "image", "video", "audio", "file", "call"];
// Types that come with an uploaded file. ("call" = a call record: who called,
// voice/video, answered or missed, how long; encrypted like a text.)
const FILE_TYPES = ["image", "video", "audio", "file"];
// crypto.randomUUID() in the browser.
const CLIENT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;


// A group message must be encrypted with the group's latest key, and not
// while the group needs a new one (someone left: they hold the current key).
// The client then makes or loads the new key and sends again ("reason").
const checkGroupEpoch = async (group, epoch) => {
    const latest = await latestEpoch(group._id);
    if (needsNewKey(group, latest)) throw new AppError("The group needs a new key first", 409, { reason: "rotate" });
    if (epoch !== latest) throw new AppError("The group's key has changed", 409, { reason: "epoch" });
};

// All the server can check about a text it can't read: its shape and size.
const checkEncrypted = (ciphertext, iv, maxBytes) => {
    if (!isBase64(ciphertext) || !isBase64(iv)) {
        throw new AppError("Encrypted message is missing or invalid", 400);
    }
    if (base64Length(iv) !== IV_BYTES) {
        throw new AppError(`Message IV must be ${IV_BYTES} bytes`, 400);
    }
    const ciphertextBytes = base64Length(ciphertext);
    if (ciphertextBytes <= AES_GCM_TAG_BYTES) {
        throw new AppError("Message content cannot be empty", 400);
    }
    if (ciphertextBytes > maxBytes) {
        throw new AppError(`Message cannot be longer than ${MAX_TEXT_LENGTH} characters`, 400);
    }
};

const createMessage = async (conversationId, currentUserId, encrypted) => {
    const { ciphertext, iv, clientId, messageType = "text", attachment, epoch } = encrypted ?? {};
    if (!SUPPORTED_TYPES.includes(messageType)) {
        throw new AppError("Unsupported message type", 400);
    }
    const hasFile = FILE_TYPES.includes(messageType);
    if (!hasFile && attachment !== undefined) {
        throw new AppError("Text messages can't have an attachment", 400);
    }
    checkEncrypted(ciphertext, iv, MAX_CIPHERTEXT_BYTES + (hasFile ? ATTACHMENT_DETAILS_BYTES : 0));

    if (clientId !== undefined && (typeof clientId !== "string" || !CLIENT_ID_PATTERN.test(clientId))) {
        throw new AppError("clientId must be a UUID", 400);
    }

    const conversation = await getChatForMember(conversationId, currentUserId);
    const isGroup = conversation.type === "group";
    // Blocks are about two people: in a group, everyone still writes.
    if (isGroup) await checkGroupEpoch(conversation, epoch);
    else await assertNotBlocked(currentUserId, otherParticipant(conversation, currentUserId), "You can't send messages in this chat");
    // The sender's own upload, made for this conversation as this kind.
    const upload = hasFile ? await getAttachableUpload(attachment?.fileId, currentUserId, conversation._id, messageType) : null;

    let message;
    try {
        message = await Message.create({
            conversationId: conversation._id,
            sender: currentUserId,
            ciphertext,
            iv,
            clientId,
            messageType,
            ...(isGroup ? { epoch } : {}),
            ...(upload ? { attachment: { fileId: upload._id, size: upload.size } } : {})
        });
    } catch (err) {
        // A retry of a message that was already saved (its reply got lost):
        // return the saved one. `duplicate` tells the caller not to announce it again.
        if (err.code === 11000 && clientId !== undefined) {
            const existing = await Message.findOne({ sender: currentUserId, clientId });
            if (existing && existing.conversationId.equals(conversation._id)) {
                return { message: existing, conversation, duplicate: true };
            }
            throw new AppError("This clientId was already used for another message", 409);
        }
        throw err;
    }

    conversation.lastMessage = { ciphertext, iv, sender: currentUserId, messageType, ...(isGroup ? { epoch } : {}) };
    conversation.lastMessageAt = message.createdAt;
    await conversation.save();

    // The conversation is returned too: the socket layer needs its
    // participants to notify each of them.
    return { message, conversation, duplicate: false };
}


const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

// One page of history, newest page first. `before` is the id of the oldest
// message the client already has (a cursor); the page holds the messages right
// before it. Cursor instead of page numbers: new messages arriving would shift
// every page and cause duplicates or gaps.
const getMessagesByConversationId = async (conversationId, currentUserId, { before, limit } = {}) => {
    const pageSize = limit === undefined ? DEFAULT_PAGE_SIZE : Number(limit);
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
        throw new AppError(`limit must be a whole number from 1 to ${MAX_PAGE_SIZE}`, 400);
    }

    const conversation = await getChatForMember(conversationId, currentUserId);
    // In a group, only what was written after the user joined.
    const joinedAt = conversation.joinedAt?.get(String(currentUserId));
    // Not the ones the user deleted for themselves.
    const filter = { conversationId: conversation._id, hiddenFor: { $ne: currentUserId }, ...(joinedAt ? { createdAt: { $gte: joinedAt } } : {}) };

    if (before !== undefined) {
        if (!mongoose.isValidObjectId(before)) {
            throw new AppError("Invalid 'before' message id", 400);
        }
        const cursor = await Message.findOne({ _id: before, conversationId: conversation._id }).select("createdAt");
        if (!cursor) {
            throw new AppError("The 'before' message is not in this conversation", 400);
        }
        // Older than the cursor; messages with the exact same timestamp are
        // ordered by _id so none are skipped or repeated.
        filter.$and = [{ $or: [
            { createdAt: { $lt: cursor.createdAt } },
            { createdAt: cursor.createdAt, _id: { $lt: cursor._id } }
        ] }];
    }

    // Fetch one extra message to know whether there is anything older.
    // Group lines name who joined or left (they may not be members any more).
    const page = await Message.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(pageSize + 1)
        .populate(SYSTEM_PEOPLE);

    const hasMore = page.length > pageSize;
    // Newest-first from the database, oldest-first for display.
    const messages = page.slice(0, pageSize).reverse();
    return { messages, hasMore };
}


// "Riya joined" and the like, in a group's history (never unread, no preview).
const SYSTEM_PEOPLE = [{ path: "system.user", select: "name username" }, { path: "system.by", select: "name username" }];
const addSystemMessage = async (groupId, kind, userId, byId, extra = {}) =>
    (await Message.create({ conversationId: groupId, sender: userId, messageType: "system", system: { kind, user: userId, ...(byId ? { by: byId } : {}), ...extra } })).populate(SYSTEM_PEOPLE);

// One message of a chat the user is in. Membership first: outsiders learn
// nothing about the chat's messages.
const findChatMessage = async (conversationId, messageId, currentUserId) => {
    const conversation = await getChatForMember(conversationId, currentUserId);
    if (!mongoose.isValidObjectId(messageId)) {
        throw new AppError("Invalid message id", 400);
    }
    const message = await Message.findOne({ _id: messageId, conversationId: conversation._id });
    if (!message || message.messageType === "deleted") {
        throw new AppError("Message not found", 404);
    }
    return { conversation, message };
};

// "Delete for everyone": my own message (or, for a group's admins, anyone's)
// within two days, read or not, like WhatsApp. What it said is deleted for
// real, with its file in storage; "This message was deleted" stays in its
// place. The chat's preview goes back to the newest message left (or none).
const DELETE_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;
const DELETABLE_TYPES = ["text", ...FILE_TYPES];

const deleteMessage = async (conversationId, messageId, currentUserId) => {
    const { conversation, message } = await findChatMessage(conversationId, messageId, currentUserId);
    const isAdmin = conversation.type === "group" && conversation.admins.some((id) => String(id) === String(currentUserId));
    if (!message.sender.equals(currentUserId) && !isAdmin) {
        throw new AppError("You can only delete your own messages", 403, { reason: "notYours" });
    }
    // Call records and "joined/left" lines stay.
    if (!DELETABLE_TYPES.includes(message.messageType)) {
        throw new AppError("This message can't be deleted", 403, { reason: "notAllowed" });
    }
    if (Date.now() - message.createdAt.getTime() > DELETE_WINDOW_MS) {
        throw new AppError("Messages can only be deleted for everyone within 2 days", 403, { reason: "tooLate" });
    }

    // Already deleted (a second tab, a retry): nothing more to do.
    const { modifiedCount } = await Message.updateOne(
        { _id: message._id, messageType: { $ne: "deleted" } },
        { $set: { messageType: "deleted", deletedBy: currentUserId }, $unset: { ciphertext: "", iv: "", epoch: "", attachment: "", reactions: "", editedAt: "" } }
    );
    if (!modifiedCount) {
        throw new AppError("Message not found", 404);
    }
    if (message.attachment) {
        // The message is gone either way; a file that couldn't be removed keeps
        // its record, so it isn't forgotten.
        await removeUpload(message.attachment.fileId).catch((err) => console.error("File removal failed:", message.attachment.fileId, err.message));
    }

    // The preview showed this message: the newest one left takes its place
    // (only if nothing newer arrived meanwhile).
    const newest = await Message.findOne({ conversationId: conversation._id, messageType: { $nin: ["system", "deleted"] } }).sort({ createdAt: -1, _id: -1 });
    await Conversation.updateOne(
        { _id: conversation._id, lastMessageAt: message.createdAt },
        { $set: {
            lastMessage: toPreview(newest),
            lastMessageAt: newest?.createdAt ?? null
        } }
    );
    return { conversation: await Conversation.findById(conversation._id), message };
};

// "Delete for me": any message, only out of my own history. Returns my chat
// preview now.
const hideMessage = async (conversationId, messageId, currentUserId) => {
    const conversation = await getChatForMember(conversationId, currentUserId);
    if (!mongoose.isValidObjectId(messageId)) {
        throw new AppError("Invalid message id", 400);
    }
    const { matchedCount } = await Message.updateOne(
        { _id: messageId, conversationId: conversation._id, messageType: { $ne: "system" } },
        { $addToSet: { hiddenFor: currentUserId } },
        { timestamps: false }
    );
    if (!matchedCount) {
        throw new AppError("Message not found", 404);
    }
    return { conversation, lastMessage: await newestFor(conversation, currentUserId) };
};

// A new text for my own text message, within 15 minutes of sending it. It
// keeps its place and time, and says "Edited".
const EDIT_WINDOW_MS = 15 * 60 * 1000;

const editMessage = async (conversationId, messageId, currentUserId, encrypted) => {
    const { conversation, message } = await findChatMessage(conversationId, messageId, currentUserId);
    if (!message.sender.equals(currentUserId)) {
        throw new AppError("You can only edit your own messages", 403, { reason: "notYours" });
    }
    if (message.messageType !== "text") {
        throw new AppError("Only text messages can be edited", 403, { reason: "notAllowed" });
    }
    if (Date.now() - message.createdAt.getTime() > EDIT_WINDOW_MS) {
        throw new AppError("Messages can only be edited within 15 minutes", 403, { reason: "tooLate" });
    }
    const { ciphertext, iv, epoch } = encrypted ?? {};
    checkEncrypted(ciphertext, iv, MAX_CIPHERTEXT_BYTES);
    const isGroup = conversation.type === "group";
    if (isGroup) await checkGroupEpoch(conversation, epoch);
    else await assertNotBlocked(currentUserId, otherParticipant(conversation, currentUserId), "You can't edit messages in this chat");

    const change = { ciphertext, iv, ...(isGroup ? { epoch } : {}) };
    const edited = await Message.findOneAndUpdate(
        { _id: message._id, messageType: "text" },
        { $set: { ...change, editedAt: new Date() } },
        { returnDocument: "after" }
    );
    if (!edited) {
        throw new AppError("Message not found", 404); // deleted meanwhile
    }
    // The chat list shows it too, if it is the newest message.
    await Conversation.updateOne(
        { _id: conversation._id, lastMessageAt: message.createdAt, "lastMessage.sender": message.sender },
        { $set: Object.fromEntries(Object.entries(change).map(([field, value]) => [`lastMessage.${field}`, value])) }
    );
    return { conversation: await Conversation.findById(conversation._id), message: edited };
};

// An emoji reaction: `reaction` ({ ciphertext, iv, epoch }) sets mine on a
// message (replacing the one before), null takes it back. The emoji is
// encrypted and padded by the client, so every reaction has the same size.
const REACTION_BYTES = 64 + AES_GCM_TAG_BYTES;

const setReaction = async (conversationId, messageId, currentUserId, reaction) => {
    const conversation = await getChatForMember(conversationId, currentUserId);
    if (!mongoose.isValidObjectId(messageId)) {
        throw new AppError("Invalid message id", 400);
    }
    const isGroup = conversation.type === "group";
    let mine = [];
    if (reaction !== null) {
        const { ciphertext, iv, epoch } = reaction ?? {};
        if (!isBase64(ciphertext) || !isBase64(iv) || base64Length(iv) !== IV_BYTES || base64Length(ciphertext) !== REACTION_BYTES) {
            throw new AppError("Encrypted reaction is missing or invalid", 400);
        }
        if (isGroup) await checkGroupEpoch(conversation, epoch);
        mine = [{ user: new mongoose.Types.ObjectId(String(currentUserId)), ciphertext, iv, ...(isGroup ? { epoch } : {}) }];
    }
    if (!isGroup) await assertNotBlocked(currentUserId, otherParticipant(conversation, currentUserId), "You can't react in this chat");

    // Someone who joined a group later can't see (or react to) what came before.
    const joinedAt = conversation.joinedAt?.get(String(currentUserId));
    // One atomic update (mine out, the new one in): two people reacting at the
    // same moment never overwrite each other.
    const message = await Message.findOneAndUpdate(
        { _id: messageId, conversationId: conversation._id, messageType: { $nin: ["system", "deleted"] }, ...(joinedAt ? { createdAt: { $gte: joinedAt } } : {}) },
        [{ $set: { reactions: { $concatArrays: [
            { $filter: { input: { $ifNull: ["$reactions", []] }, cond: { $ne: ["$$this.user", new mongoose.Types.ObjectId(String(currentUserId))] } } },
            mine
        ] } } }],
        { returnDocument: "after", updatePipeline: true, timestamps: false }
    );
    if (!message) {
        throw new AppError("Message not found", 404);
    }
    return { conversation, message };
};

export {
    addSystemMessage,
    createMessage,
    deleteMessage,
    editMessage,
    getMessagesByConversationId,
    hideMessage,
    setReaction
}
