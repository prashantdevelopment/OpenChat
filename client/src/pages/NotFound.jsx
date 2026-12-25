import { Link } from "react-router";
import AuthCard from "../components/AuthCard.jsx";
import PageMeta from "../components/PageMeta.jsx";
import { Button } from "@/components/ui/button";

const NotFound = () => (
  <AuthCard title="Page not found" description="The link may be old, or have a typo in it.">
    <PageMeta title="Page not found" noindex />
    <Button render={<Link to="/chat" />} size="lg" className="max-sm:w-full">
      Go to your chats
    </Button>
  </AuthCard>
);

export default NotFound;
