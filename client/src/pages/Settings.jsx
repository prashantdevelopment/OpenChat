import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { ArrowLeftIcon, BellIcon, DownloadIcon, LockKeyholeIcon, LogOutIcon, PaletteIcon, ShieldCheckIcon } from "lucide-react";
import { useAuth } from "../auth/AuthContext.js";
import AppFrame from "../components/AppFrame.jsx";
import Avatar from "../components/Avatar.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import PageMeta from "../components/PageMeta.jsx";
import { useBackTo } from "../hooks/useBackTo.js";
import { useMediaQuery } from "../hooks/useMediaQuery.js";
import { displayName, handle } from "../lib/people.js";
import AppearanceSettings from "../settings/AppearanceSettings.jsx";
import InstallSettings from "../settings/InstallSettings.jsx";
import NotificationSettings from "../settings/NotificationSettings.jsx";
import PrivacySettings from "../settings/PrivacySettings.jsx";
import ProfileSettings from "../settings/ProfileSettings.jsx";
import SecuritySettings from "../settings/SecuritySettings.jsx";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const HOME = "/settings";
// Each at /settings/<slug>. The profile is the card on top of the menu.
const PROFILE = { slug: "profile", label: "Profile", Page: ProfileSettings };
const SECTIONS = [
  { slug: "appearance", label: "Appearance", about: "Dark mode, colour, wallpaper", Icon: PaletteIcon, Page: AppearanceSettings },
  { slug: "notifications", label: "Notifications", about: "Sound, message text, alerts", Icon: BellIcon, Page: NotificationSettings },
  { slug: "privacy", label: "Privacy", about: "Read receipts, Discover, blocked", Icon: LockKeyholeIcon, Page: PrivacySettings },
  { slug: "security", label: "Security", about: "Password, fingerprint, devices", Icon: ShieldCheckIcon, Page: SecuritySettings },
  { slug: "app", label: "Install the app", about: "On your home screen", Icon: DownloadIcon, Page: InstallSettings },
];

const ROW = "flex min-h-15 w-full cursor-pointer items-center gap-4 rounded-2xl px-3 py-2 text-left no-underline hover:bg-accent focus-visible:-outline-offset-2 aria-[current=page]:bg-muted";

const SettingsMenu = ({ current }) => {
  const { currentUser, logout } = useAuth();
  const { section } = useParams();
  const { state } = useLocation();
  const Title = current ? "h2" : "h1";
  const [leaving, setLeaving] = useState(false);
  const name = displayName(currentUser);
  // Beside an open section (wide screens) the next one takes its place, so
  // Back leaves Settings in one press.
  const linkTo = (slug) => ({
    to: `${HOME}/${slug}`,
    replace: Boolean(section),
    state: section ? state : { from: HOME },
    "aria-current": current === slug ? "page" : undefined,
  });

  return (
    <>
      <Title className="px-5 pt-[calc(env(safe-area-inset-top)+1rem)] pb-2 text-2xl font-extrabold md:pt-5">Settings</Title>
      <nav aria-label="Settings" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-28 md:pb-3">
        <Link {...linkTo(PROFILE.slug)} className={cn(ROW, "py-3")}>
          <Avatar name={name} avatarId={currentUser.avatar} className="size-16" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-semibold">{name}</span>
            <span className="block truncate text-muted-foreground">{handle(currentUser)}</span>
            <span className="sr-only">, edit your profile</span>
          </span>
        </Link>
        <ul className="py-2">
          {SECTIONS.map(({ slug, label, about, Icon }) => (
            <li key={slug}>
              <Link {...linkTo(slug)} className={ROW}>
                <Icon aria-hidden="true" className={cn("mx-1 size-6 shrink-0", current === slug ? "text-brand" : "text-muted-foreground")} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{label}</span>
                  <span className="block truncate text-sm text-muted-foreground">{about}</span>
                </span>
              </Link>
            </li>
          ))}
          <li>
            <button type="button" data-slot="logout" onClick={() => setLeaving(true)} className={cn(ROW, "font-semibold text-destructive-foreground")}>
              <LogOutIcon aria-hidden="true" className="mx-1 size-6 shrink-0" />
              Log out
            </button>
          </li>
        </ul>
      </nav>
      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title="Log out?"
        description={`To read your messages here again, you'll need your ${currentUser.hasPassword === false ? "encryption " : ""}password.`}
        action="Log out"
        onConfirm={logout}
      />
    </>
  );
};

// Settings: a menu, and one page per section. Wide screens show both side by
// side, like the chats (the profile first); phones one at a time.
const Settings = () => {
  const { section } = useParams();
  const isWide = useMediaQuery("(min-width: 768px)");
  const back = useBackTo(HOME);
  const headingRef = useRef(null);
  const chosen = [PROFILE, ...SECTIONS].find(({ slug }) => slug === section);
  const open = chosen ?? (isWide ? PROFILE : null);

  // A section was opened: screen readers and the keyboard go on from its title.
  useEffect(() => {
    if (section) headingRef.current?.focus({ preventScroll: true });
  }, [section]);

  if (section && !chosen) return <Navigate to={HOME} replace />;

  const MenuTag = open ? "aside" : "main";
  return (
    <AppFrame fixed panels hideTabs={Boolean(open)}>
      <PageMeta title={chosen ? `${chosen.label} · Settings` : "Settings"} noindex />
      <div className="grid min-h-0 flex-1 md:grid-cols-[20rem_minmax(0,1fr)] md:gap-3 lg:grid-cols-[25rem_minmax(0,1fr)]">
        {isWide || !open ? (
          <MenuTag id={open ? undefined : "main"} className="flex min-h-0 min-w-0 flex-col md:overflow-hidden md:rounded-3xl md:bg-background">
            <SettingsMenu current={open?.slug} />
          </MenuTag>
        ) : null}
        {open ? (
          <main id="main" className="flex min-h-0 min-w-0 flex-col md:overflow-hidden md:rounded-3xl md:bg-background">
            {/* key: each section starts at its top. */}
            <div key={open.slug} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <header className="sticky top-0 z-20 flex items-center gap-1 bg-background px-2 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2 md:mx-auto md:max-w-2xl md:px-8 md:pt-6">
                <Button variant="ghost" size="icon-xl" aria-label="Back to Settings" className="md:hidden" onClick={back}>
                  <ArrowLeftIcon aria-hidden="true" />
                </Button>
                <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold outline-none">
                  {open.label}
                </h1>
              </header>
              <div className="mx-auto max-w-2xl px-5 pt-2 pb-[calc(env(safe-area-inset-bottom)+2rem)] md:px-8">
                <open.Page />
              </div>
            </div>
          </main>
        ) : null}
      </div>
    </AppFrame>
  );
};

export default Settings;
