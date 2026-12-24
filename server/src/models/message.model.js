import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  
    conversationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Conversation",
        required: true
    },

    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    // End-to-end encrypted text (AES-GCM, see client/src/crypto/messages.js).
    // The server stores it but can never read it. message.service.js checks
    // the sizes before saving. System lines and deleted messages have none.
    ciphertext: {
        type: String,
        required: function () { return !["system", "deleted"].includes(this.messageType); }
    },
    iv: {
        type: String,
        required: function () { return !["system", "deleted"].includes(this.messageType); }
    },
    // Group messages: which generation of the group key encrypted it (step 68).
    epoch: {
        type: Number,
        default: undefined
    },
    // A line the server writes in a group ("Riya joined"): who, and who did it
    // (an admin removing someone). Metadata the server has anyway, no text.
    system: {
        type: new mongoose.Schema({
            kind: { type: String, enum: ["created", "joined", "left", "removed", "renamed", "admin"], required: true },
            user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
            by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
            // "renamed": the new name.
            name: { type: String }
        }, { _id: false }),
        default: undefined
    },
    // Random id (UUID) the sender's browser gives the message before sending.
    // If the reply gets lost and the browser retries, the server recognises
    // the same message instead of saving it twice (idempotency key).
    clientId: {
        type: String
    },
    messageType: {
        type: String,
        // "deleted": what is left of a message deleted for everyone (who and
        // when, nothing of what it said).
        enum: ["text", "image", "video", "audio", "file", "call", "system", "deleted"],
        default: "text",
        required: true
    },
    // Image, video, voice and file messages: the uploaded (encrypted) file. Its key
    // and details (type, name, size, caption) are inside the ciphertext above.
    attachment: {
        type: new mongoose.Schema({
            fileId: { type: String, required: true },
            size: { type: Number, required: true }
        }, { _id: false }),
        default: undefined
    },
    // Emoji reactions, at most one per person. The emoji is encrypted like a
    // message (client/src/lib/reactions.js), always the same size, so the
    // server knows that someone reacted but not with what.
    reactions: {
        type: [new mongoose.Schema({
            user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
            ciphertext: { type: String, required: true },
            iv: { type: String, required: true },
            epoch: { type: Number }
        }, { _id: false })],
        default: undefined
    },
    // When its sender last changed the text.
    editedAt: { type: Date, default: undefined },
    // Who deleted it for everyone (the sender, or a group's admin).
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: undefined },
    // Who deleted it only for themselves. Nobody else's business, so it is
    // never loaded (or sent) unless asked for.
    hiddenFor: {
        type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
        default: undefined,
        select: false
    }
    // Read state lives on the Conversation (lastReadAt), not on each message.
},
    {
        timestamps: true
    }


)

// Equality (conversationId) → Sort (createdAt, _id). Serves the paginated
// history (newest first, cursor on createdAt/_id) and the unread count
// (conversationId + createdAt range) without scanning other conversations.
messageSchema.index({ conversationId: 1, createdAt: -1, _id: -1 });

// Which message uses a file (the clean-up of unused uploads). Partial: only
// messages with a file.
messageSchema.index(
    { "attachment.fileId": 1 },
    { partialFilterExpression: { "attachment.fileId": { $exists: true } } }
);

// One clientId per sender. Partial: older messages have no clientId.
messageSchema.index(
    { sender: 1, clientId: 1 },
    { unique: true, partialFilterExpression: { clientId: { $type: "string" } } }
);

const Message = mongoose.model("Message", messageSchema);

export default Message;