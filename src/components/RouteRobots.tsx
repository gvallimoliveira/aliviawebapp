import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { applyRobots } from "@/lib/seo";

/** Keeps robots/canonical right on every in-app navigation (private and unknown routes stay out of search). */
const RouteRobots = () => {
  const { pathname } = useLocation();
  useEffect(() => { applyRobots(pathname); }, [pathname]);
  return null;
};

export default RouteRobots;
