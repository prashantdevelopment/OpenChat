import { useLocation, useNavigate } from "react-router";

// Back from a page inside another one (a state in Discover, a section of
// Settings) to its parent. Links to it carry `state={{ from: parent }}`: then
// this is the same as the phone's back button, so the two never go round in
// circles. Opened directly (a shared link): the parent takes its place.
export const useBackTo = (parent) => {
  const navigate = useNavigate();
  const { state } = useLocation();
  return () => (state?.from === parent ? navigate(-1) : navigate(parent, { replace: true }));
};
