import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { CameraIcon, CheckIcon, FileIcon, ImagesIcon, MicIcon, PencilIcon, PlusIcon, ReplyIcon, SendHorizontalIcon, SmileIcon, Trash2Icon, VideoIcon, XIcon } from "lucide-react";
import EmojiPicker from "./EmojiPicker.jsx";
import Quote from "./Quote.jsx";
import { MAX_MESSAGE_LENGTH } from "../crypto/messages.js";
import { canRecordVoice, useVoiceRecorder } from "../hooks/useVoiceRecorder.js";
import { useMediaQuery } from "../hooks/useMediaQuery.js";
import { formatDuration, formatFileSize, prepareAttachment, voicePeaks } from "../lib/attachments.js";
import { getDraft, setDraft } from "../lib/drafts.js";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";

// Show how many characters are left once the text gets this close to the limit.
const COUNTER_FROM = MAX_MESSAGE_LENGTH - 200;
const MAX_FILES = 10; // sent one after the other

// Where a message is written: text with emoji, photos, videos and files (chosen,
// pasted, or dropped on the chat through ref.addFiles) and voice messages.
// What was typed and not sent stays as the chat's draft.
// replyTo: { quote, name } shown above the text; editing: { id, text } puts one
// of my messages in the box to correct.
// onSendText(text) and onSendFiles(files, caption) resolve to false if nothing
// could be sent; then it is all put back. onSaveEdit(text) saves the correction.
const Composer = ({ ref, conversationId, disabled, typing, replyTo, onCancelReply, editing, onCancelEdit, onSendText, onSendFiles, onSaveEdit }) => {
  const [text, setText] = useState(() => getDraft(conversationId));
  // Chosen files (lib/attachments.js, plus a previewUrl); the text becomes the
  // first one's caption.
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const mediaInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const isTouch = useMediaQuery("(pointer: coarse)");
  // At the time limit the recording is sent (sendVoice is defined below).
  const voice = useVoiceRecorder({ onLimit: () => sendVoice() });
  const isRecording = voice.status !== "idle";
  const voiceSendRef = useRef(null);
  const canSend = Boolean(text.trim()) || files.length > 0;

  // The mic button disappears when recording starts and the recording bar when
  // it ends: move keyboard focus along, so it is never lost (and Escape works).
  const wasRecording = useRef(false);
  useEffect(() => {
    if (voice.status === "recording") voiceSendRef.current?.focus();
    if (voice.status === "idle" && wasRecording.current) inputRef.current?.focus();
    wasRecording.current = voice.status !== "idle";
  }, [voice.status]);

  // The draft: kept while typing, not while correcting an older message.
  useEffect(() => {
    if (!editing) setDraft(conversationId, text);
  }, [conversationId, editing, text]);

  // Correcting a message: its text takes the box, and the draft comes back after.
  const [editingId, setEditingId] = useState(null);
  if ((editing?.id ?? null) !== editingId) {
    setEditingId(editing?.id ?? null);
    setText(editing ? editing.text : getDraft(conversationId));
  }
  useEffect(() => {
    if (!editing && !replyTo) return;
    const input = inputRef.current;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }, [editing, replyTo]);

  // It grows with its text (up to max-h, then it scrolls).
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }, [text, isRecording]);

  const addFiles = async (chosen) => {
    setError("");
    const list = [...chosen].slice(0, MAX_FILES - files.length);
    if (list.length < chosen.length) setError(`You can send ${MAX_FILES} files at a time.`);
    for (const file of list) {
      try {
        const prepared = await prepareAttachment(file);
        setFiles((prev) => [...prev, { ...prepared, id: crypto.randomUUID(), previewUrl: URL.createObjectURL(prepared.blob) }]);
      } catch (reason) {
        setError(reason.message);
      }
    }
    inputRef.current?.focus();
  };
  useImperativeHandle(ref, () => ({ addFiles, focus: () => inputRef.current?.focus() }));

  const choose = (e) => {
    const chosen = [...e.target.files];
    e.target.value = ""; // choosing the same file again still triggers onChange
    if (chosen.length) addFiles(chosen);
  };
  const removeFile = (file) => {
    URL.revokeObjectURL(file.previewUrl);
    setFiles((prev) => prev.filter((item) => item !== file));
    inputRef.current?.focus();
  };

  const send = async () => {
    const typed = text.trim();
    if (disabled || !canSend) return;
    if (editing) {
      onSaveEdit(typed);
      return;
    }
    // Cleared right away so a fast second Enter can't send it twice.
    const sentFiles = files;
    setText("");
    setFiles([]);
    setError("");
    typing.stop();
    inputRef.current?.focus();
    const ok = sentFiles.length ? await onSendFiles(sentFiles, typed) : await onSendText(typed);
    if (ok) return;
    setText((current) => current || typed);
    setFiles(sentFiles);
    setError("That couldn't be encrypted. Please try again.");
  };

  const sendVoice = async () => {
    const recording = await voice.stop();
    if (!recording) return;
    onSendFiles(
      [
        {
          kind: "audio",
          blob: recording.blob,
          mime: recording.mime,
          name: "Voice message",
          width: 0,
          height: 0,
          duration: recording.duration,
          peaks: await voicePeaks(recording.blob),
          previewUrl: URL.createObjectURL(recording.blob),
        },
      ],
      "",
    );
  };

  const insertEmoji = (emoji) => {
    const input = inputRef.current;
    const { selectionStart: start, selectionEnd: end } = input;
    const next = (text.slice(0, start) + emoji + text.slice(end)).slice(0, MAX_MESSAGE_LENGTH);
    setText(next);
    typing.onInput(next);
    requestAnimationFrame(() => input.setSelectionRange(start + emoji.length, start + emoji.length));
  };

  // Enter sends on a keyboard. On a touch screen there is no Shift+Enter, so
  // Enter adds a new line there and the Send button sends.
  const onKeyDown = (e) => {
    if (e.key === "Escape" && (editing || replyTo)) {
      e.preventDefault();
      if (editing) onCancelEdit();
      else onCancelReply();
      return;
    }
    // isComposing: Enter that confirms a word in an input method (e.g. Hindi
    // transliteration) must not send the message.
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || isTouch) return;
    e.preventDefault();
    send();
  };

  return (
    <form
      className="pb-safe relative shrink-0"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div className="mx-auto max-w-5xl px-2 pb-2 md:px-6 md:pb-4 lg:px-10">
        {error || voice.error ? (
          <p role="alert" className="mx-1 mb-1.5 w-fit rounded-full bg-bubble px-3.5 py-1.5 text-sm font-medium text-destructive-foreground">
            {error || voice.error}
          </p>
        ) : null}
        {/* Announced once when recording starts (the timer itself isn't read out). */}
        <p role="status" className="sr-only">
          {isRecording ? "Recording a voice message" : ""}
        </p>
        {isRecording ? (
          // Escape = cancel.
          <div className="flex h-14 items-center gap-2 rounded-[1.75rem] bg-bubble p-1.5" onKeyDown={(e) => e.key === "Escape" && voice.cancel()}>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Button variant="ghost" size="icon-lg" className="text-destructive-foreground" aria-label="Cancel recording" onClick={voice.cancel}>
                <Trash2Icon aria-hidden="true" />
              </Button>
              <span aria-hidden="true" className="size-2.5 shrink-0 animate-pulse rounded-full bg-destructive" />
              <span aria-hidden="true" className="font-semibold tabular-nums">
                {voice.status === "starting" ? "0:00" : formatDuration(voice.seconds)}
              </span>
              <span className="truncate text-muted-foreground">{voice.status === "starting" ? "Getting the microphone…" : "Speak now"}</span>
            </div>
            <Button ref={voiceSendRef} size="icon" className="size-11" aria-label="Send voice message" disabled={voice.status !== "recording"} onClick={sendVoice}>
              <SendHorizontalIcon aria-hidden="true" className="size-5.5" />
            </Button>
          </div>
        ) : (
          <div>
            <div className="rounded-[1.75rem] bg-bubble has-[textarea:focus-visible]:outline-[1.5px] has-[textarea:focus-visible]:outline-ring/60">
              {editing || replyTo ? (
                <div className="flex items-center gap-2 px-2 pt-2">
                  {editing ? (
                    <p className="flex min-w-0 flex-1 items-center gap-2 px-2 text-sm font-semibold text-brand">
                      <PencilIcon aria-hidden="true" className="size-4" />
                      Editing message
                    </p>
                  ) : (
                    <>
                      <ReplyIcon aria-hidden="true" className="ml-1.5 size-5 shrink-0 text-muted-foreground" />
                      <span className="sr-only">Replying to</span>
                      <Quote quote={replyTo.quote} name={replyTo.name} />
                    </>
                  )}
                  <Button variant="ghost" size="icon" aria-label={editing ? "Stop editing" : "Don't reply"} onClick={editing ? onCancelEdit : onCancelReply}>
                    <XIcon aria-hidden="true" />
                  </Button>
                </div>
              ) : null}
              {files.length > 0 && !editing ? (
                <ul aria-label="Ready to send" className="flex gap-2 overflow-x-auto px-3 pt-3">
                  {files.map((file) => (
                    <li key={file.id} className="relative shrink-0">
                      {file.kind === "image" ? (
                        <img src={file.previewUrl} alt={file.name} className="size-20 rounded-xl object-cover" />
                      ) : (
                        <span className="flex h-20 w-36 flex-col justify-between rounded-xl bg-muted p-2.5 text-xs">
                          {file.kind === "video" ? <VideoIcon aria-hidden="true" className="size-5" /> : <FileIcon aria-hidden="true" className="size-5" />}
                          <span>
                            <span className="block truncate font-semibold" title={file.name}>
                              {file.name}
                            </span>
                            <span className="text-muted-foreground">
                              {file.kind === "video" && file.duration ? `${formatDuration(file.duration)} · ` : ""}
                              {formatFileSize(file.blob.size)}
                            </span>
                          </span>
                        </span>
                      )}
                      <Button size="icon-sm" className="absolute -top-1.5 -right-1.5 size-6 bg-foreground text-background hover:bg-foreground/85" aria-label={`Remove ${file.name}`} onClick={() => removeFile(file)}>
                        <XIcon aria-hidden="true" className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="flex items-end gap-0.5 p-1.5">
                {editing ? null : (
                  <Menu>
                    <MenuTrigger
                      render={
                        <Button variant="ghost" size="icon-lg" className="text-muted-foreground" aria-label="Attach a photo, video or file" disabled={disabled}>
                          <PlusIcon aria-hidden="true" className="size-6" />
                        </Button>
                      }
                    />
                    <MenuPopup side="top" sideOffset={10}>
                      <MenuItem onClick={() => mediaInputRef.current.click()}>
                        <ImagesIcon aria-hidden="true" />
                        Photos and videos
                      </MenuItem>
                      {isTouch ? (
                        <MenuItem onClick={() => cameraInputRef.current.click()}>
                          <CameraIcon aria-hidden="true" />
                          Camera
                        </MenuItem>
                      ) : null}
                      <MenuItem onClick={() => fileInputRef.current.click()}>
                        <FileIcon aria-hidden="true" />
                        File
                      </MenuItem>
                    </MenuPopup>
                  </Menu>
                )}
                <textarea
                  ref={inputRef}
                  rows={1}
                  dir="auto"
                  className="max-h-36 min-h-11 min-w-0 flex-1 resize-none border-0 bg-transparent px-1.5 py-2.5 leading-6 outline-none placeholder:text-muted-foreground focus-visible:outline-none"
                  aria-label="Message"
                  aria-describedby="composer-hint"
                  placeholder={files.length ? "Add a caption" : "Message"}
                  maxLength={MAX_MESSAGE_LENGTH}
                  enterKeyHint={isTouch ? "enter" : "send"}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (!editing) typing.onInput(e.target.value);
                  }}
                  onKeyDown={onKeyDown}
                  onPaste={(e) => {
                    if (!e.clipboardData.files.length || editing) return;
                    e.preventDefault();
                    addFiles(e.clipboardData.files);
                  }}
                />
                {isTouch ? null : (
                  <EmojiPicker
                    onPick={insertEmoji}
                    finalFocus={inputRef}
                    trigger={
                      <Button variant="ghost" size="icon-lg" className="text-muted-foreground" aria-label="Emoji">
                        <SmileIcon aria-hidden="true" className="size-6" />
                      </Button>
                    }
                  />
                )}
                <input ref={mediaInputRef} type="file" accept="image/*,video/*" multiple hidden onChange={choose} />
                <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" hidden onChange={choose} />
                <input ref={fileInputRef} type="file" multiple hidden onChange={choose} />
                {/* One button that changes: the mic while nothing is written, then Send.
                    Disabled until the encryption key for this chat is ready. */}
                {!canSend && !editing && canRecordVoice() ? (
                  <Button size="icon" className="size-11" aria-label="Record voice message" disabled={disabled} onClick={voice.start}>
                    <MicIcon aria-hidden="true" className="size-5.5" />
                  </Button>
                ) : (
                  // The keyboard stays open on phones: the button doesn't take focus.
                  <Button type="submit" size="icon" className="size-11" aria-label={editing ? "Save" : "Send"} disabled={disabled || !canSend} onPointerDown={(e) => e.preventDefault()}>
                    {editing ? <CheckIcon aria-hidden="true" className="size-5.5" /> : <SendHorizontalIcon aria-hidden="true" className="size-5.5" />}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
        <p id="composer-hint" className="sr-only">
          {isTouch ? "Use the Send button to send." : "Enter sends, Shift+Enter adds a new line."}
        </p>
        {text.length >= COUNTER_FROM ? <p className="mt-1 mr-16 text-right text-xs text-muted-foreground">{MAX_MESSAGE_LENGTH - text.length} characters left</p> : null}
      </div>
    </form>
  );
};

export default Composer;
