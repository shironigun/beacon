import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { demoRequested } from "./state/bootData";
import { buildDemo } from "./demo/demoData";

// The demo boots exactly like a downloaded export: from embedded data, with no API calls.
if (demoRequested() && !window.__BEACON_DATA__) window.__BEACON_DATA__ = buildDemo();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
