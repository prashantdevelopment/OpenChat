import { Outlet } from "react-router";
import ThemeToggle from "./ThemeToggle.jsx";

// Frame for pages outside the chat (login, register, 404, unlock): the theme
// toggle in the corner. Used as a layout route (renders the child route) or
// around children directly.
const PublicLayout = ({ children }) => (
  <div className="relative">
    {children ?? <Outlet />}
    <ThemeToggle className="absolute top-[calc(env(safe-area-inset-top)+0.75rem)] right-3 lg:top-6 lg:right-6" />
  </div>
);

export default PublicLayout;
