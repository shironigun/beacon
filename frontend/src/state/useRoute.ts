import { useEffect, useState } from "react";

export type Route = "summary" | "detail" | "ai";

const VALID: Route[] = ["summary", "detail", "ai"];

function parse(hash: string): Route {
  const id = hash.replace(/^#/, "");
  return (VALID.includes(id as Route) ? id : "summary") as Route;
}

export function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));

  useEffect(() => {
    const handler = () => setRoute(parse(window.location.hash));
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);

  const navigate = (r: Route) => {
    window.location.hash = r;
  };

  return [route, navigate];
}
