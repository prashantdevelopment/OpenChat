import { PlusIcon } from "lucide-react";

const QUESTIONS = [
  ["Can OpenChat read my messages?", "No. They are locked in your browser and only opened on the devices of the people in the chat. What we do see: who has an account, who writes to whom and when, so messages can be delivered."],
  ["Do I need my phone number?", "No. You sign up with an email address or with Google, and pick a username. Nobody sees your email."],
  ["What can strangers see about me?", "Your name, username, photo, bio and state. You can hide from Discover, and block or report anyone."],
  ["What if I forget my password?", "Your password is also the key to your messages, so nobody can bring them back without it, us included. A device that is already logged in, or unlocks with your fingerprint, still opens them."],
  ["Does it cost anything?", "No, it's free and has no ads."],
];

const Questions = () => (
  <section aria-labelledby="questions-heading" className="grid gap-6 rounded-3xl bg-background p-6 md:p-9 lg:grid-cols-[2fr_3fr] lg:p-14">
    <h2 id="questions-heading" className="text-3xl leading-tight font-extrabold md:text-4xl">
      Good to know
    </h2>
    <div>
      {QUESTIONS.map(([question, answer]) => (
        <details key={question} name="questions" className="group">
          <summary className="-mx-3 flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-3 py-3 text-lg leading-snug font-semibold hover:bg-accent [&::-webkit-details-marker]:hidden">
            {question}
            <PlusIcon aria-hidden="true" className="size-5.5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" />
          </summary>
          <p className="max-w-2xl pt-1 pb-5 text-muted-foreground">{answer}</p>
        </details>
      ))}
    </div>
  </section>
);

export default Questions;
