import { Link, Navigate } from "react-router";
import { useAuth } from "../auth/AuthContext.js";
import { Mark, Wordmark } from "../components/Brand.jsx";
import InstallAppButton from "../components/InstallAppButton.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import AcrossIndia from "../landing/AcrossIndia.jsx";
import Features from "../landing/Features.jsx";
import PhonePreview from "../landing/PhonePreview.jsx";
import Questions from "../landing/Questions.jsx";
import { Button } from "@/components/ui/button";

// The site's own address, set at deploy (vite.config.js).
const SITE_URL = import.meta.env.VITE_SITE_URL?.replace(/\/+$/, "");
const STRUCTURED_DATA = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "OpenChat",
  description: "Private, end-to-end encrypted messages, photos, voice notes and calls with people across India.",
  applicationCategory: "CommunicationApplication",
  operatingSystem: "Any (web browser)",
  inLanguage: ["en-IN", "hi-IN"],
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
  ...(SITE_URL ? { url: `${SITE_URL}/` } : {}),
});

// A panel in the colour of my messages, with the kolam on it. Its buttons are
// white, or an outline on the colour.
const PANEL = "relative overflow-hidden rounded-3xl bg-bubble-own text-bubble-own-foreground";
const ON_PANEL = "bg-white text-[#101917] hover:bg-white/88 focus-visible:ring-white focus-visible:ring-offset-bubble-own";
const OUTLINE_ON_PANEL = "border-white/50 text-white hover:bg-white/12 focus-visible:ring-white focus-visible:ring-offset-bubble-own";
const PanelLines = () => <span aria-hidden="true" className="kolam-lines [--canvas-line:rgb(255_255_255/0.08)]" />;

// Public landing page at "/", made of panels like the app. Someone already
// logged in goes straight to their chats, like /login and /register do.
const Landing = () => {
  const { currentUser } = useAuth();
  if (currentUser) return <Navigate to="/chat" replace />;

  return (
    <div className="min-h-dvh bg-desk text-foreground">
      <title>OpenChat: private, end-to-end encrypted chat for India</title>
      {SITE_URL ? <link rel="canonical" href={`${SITE_URL}/`} /> : null}
      {/* What search engines show about the app (schema.org). Static data. */}
      <script type="application/ld+json">{STRUCTURED_DATA}</script>
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-primary px-4 py-2 text-primary-foreground no-underline focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <div className="mx-auto flex max-w-[90rem] flex-col gap-2 px-2 pb-2 md:gap-3 md:px-3 md:pb-3">
        <header className="flex items-center justify-between gap-2 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] md:px-6 md:pt-3">
          <Wordmark className="text-2xl text-brand" />
          <nav aria-label="Account" className="flex items-center gap-1">
            <InstallAppButton className="mr-1 max-md:hidden" />
            <Button render={<Link to="/login" />} variant="ghost" className="pointer-coarse:h-11">
              Log in
            </Button>
            <ThemeToggle />
          </nav>
        </header>

        <main id="main" className="flex flex-col gap-2 md:gap-3">
          <section aria-labelledby="hero-heading" className={`${PANEL} grid gap-10 px-6 pt-10 md:px-9 lg:h-[min(44rem,calc(100dvh-5.5rem))] lg:min-h-136 lg:grid-cols-[6fr_5fr] lg:px-14 lg:pt-0`}>
            <PanelLines />
            <div className="relative self-center lg:py-10">
              <h1 id="hero-heading" className="text-[2.75rem] leading-[1.02] font-extrabold text-balance sm:text-6xl xl:text-7xl">
                Say it to them, and to nobody else
              </h1>
              <p className="mt-5 max-w-lg text-lg leading-snug md:text-xl">
                Messages, photos and calls that only the people in the chat can open. Free, and no phone number needed.
              </p>
              <div className="mt-8 flex flex-wrap gap-3 max-sm:*:w-full">
                <Button render={<Link to="/register" />} size="lg" className={ON_PANEL}>
                  Create an account
                </Button>
                <InstallAppButton size="lg" className={OUTLINE_ON_PANEL} />
              </div>
            </div>
            {/* The phone stands in the panel's lower edge. */}
            <div className="relative mx-auto h-96 w-full max-w-84 sm:h-120 lg:h-full">
              <PhonePreview className="absolute inset-x-0 top-0 h-160 lg:top-14 lg:h-176" />
            </div>
          </section>

          <Features />
          <AcrossIndia />
          <Questions />

          <section aria-labelledby="join-heading" className={`${PANEL} flex flex-col items-center px-6 py-14 text-center md:py-20`}>
            <PanelLines />
            <Mark className="relative size-20 md:size-24" />
            <h2 id="join-heading" className="relative mt-6 text-3xl leading-tight font-extrabold text-balance md:text-5xl">
              Pick a username and say hello
            </h2>
            <Button render={<Link to="/register" />} size="lg" className={`mt-7 ${ON_PANEL}`}>
              Create an account
            </Button>
          </section>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] text-sm text-muted-foreground md:px-6">
          <p>© {new Date().getFullYear()} OpenChat. Made in India.</p>
          <nav aria-label="Footer" className="flex gap-5">
            <Link to="/login" className="flex min-h-11 items-center text-foreground no-underline hover:underline">
              Log in
            </Link>
            <Link to="/register" className="flex min-h-11 items-center text-foreground no-underline hover:underline">
              Create an account
            </Link>
          </nav>
        </footer>
      </div>
    </div>
  );
};

export default Landing;
