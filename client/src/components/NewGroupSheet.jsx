import { useState } from "react";
import FormAlert from "./FormAlert.jsx";
import FormField from "./FormField.jsx";
import { PersonChoice } from "./PersonRow.jsx";
import { Sheet, SheetPopup } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { createGroupWithKey } from "../lib/groupKeys.js";
import { useAuth } from "../auth/AuthContext.js";

const MAX_NAME_LENGTH = 50;

// "New group": a name and people from my chats. They get an invite, with the
// group's key locked for them (end to end); nobody is added before accepting. Only chats someone wrote in are offered (the server
// accepts only those), and nobody I blocked.
// onClosed: runs once the sheet has finished closing.
const NewGroupSheet = ({ open, onOpenChange, onClosed, conversations, currentUserId, onCreated }) => {
  const { currentUser, privateKey } = useAuth();
  const [name, setName] = useState("");
  const [filter, setFilter] = useState("");
  const [chosen, setChosen] = useState([]);
  const [nameError, setNameError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const people = conversations
    .filter((conversation) => conversation.lastMessageAt && !conversation.blockedByMe)
    .map((conversation) => conversation.participants.find((participant) => participant._id !== currentUserId))
    .filter(Boolean);
  const query = filter.trim().toLowerCase();
  const shown = query ? people.filter((person) => `${person.name ?? ""} ${person.username}`.toLowerCase().includes(query)) : people;

  const reset = () => {
    setName("");
    setFilter("");
    setChosen([]);
    setNameError(null);
    setFormError(null);
  };
  const toggle = (id) => setChosen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNameError(null);
    setFormError(null);
    if (!name.trim()) {
      setNameError("Give the group a name");
      document.getElementById("group-name")?.focus();
      return;
    }
    if (chosen.length === 0) {
      setFormError("Choose at least one person to invite");
      return;
    }
    setIsSubmitting(true);
    try {
      const group = await createGroupWithKey(currentUser, privateKey, name, people.filter((person) => chosen.includes(person._id)));
      reset();
      onCreated(group);
    } catch (error) {
      const data = error.response?.data;
      if (data?.errors?.name) {
        setNameError(data.errors.name);
        document.getElementById("group-name")?.focus();
      } else setFormError(data?.message ?? (error.person ? error.message : "Couldn't create the group. Check your connection and try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
      onOpenChangeComplete={(next) => !next && onClosed?.()}
    >
      <SheetPopup title="New group">
        <form onSubmit={handleSubmit} noValidate className="flex min-h-full flex-col">
          <div className="px-5 pt-2 pb-4">
            <FormField id="group-name" label="Group name" error={nameError}>
              {(props) => (
                <input {...props} type="text" className="field" maxLength={MAX_NAME_LENGTH} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
              )}
            </FormField>
          </div>

          <fieldset className="min-h-0 flex-1 px-5 pb-4">
            <legend className="float-left w-full text-sm font-semibold">Who to invite{chosen.length ? ` · ${chosen.length} chosen` : ""}</legend>
            <p className="clear-both mb-2 text-sm text-muted-foreground">People you already chat with. They join when they accept.</p>
            {people.length > 6 ? (
              <input
                type="search"
                aria-label="Search your chats"
                placeholder="Search your chats"
                className="field mb-2"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            ) : null}
            {people.length === 0 ? (
              <p className="py-4 text-muted-foreground">Write to someone first: groups are made from your chats.</p>
            ) : shown.length === 0 ? (
              <p className="py-4 text-muted-foreground">No chat matches “{filter}”.</p>
            ) : (
              <ul>
                {shown.map((person) => (
                  <PersonChoice key={person._id} user={person} checked={chosen.includes(person._id)} onChange={() => toggle(person._id)} />
                ))}
              </ul>
            )}
          </fieldset>

          <div className="sticky bottom-0 space-y-3 bg-background px-5 pt-2 pb-5">
            {formError ? <FormAlert>{formError}</FormAlert> : null}
            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              {chosen.length ? `Create and invite ${chosen.length}` : "Create group"}
            </Button>
          </div>
        </form>
      </SheetPopup>
    </Sheet>
  );
};

export default NewGroupSheet;
