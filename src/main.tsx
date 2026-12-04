import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { useMarket } from "./store";
import type { Screen } from "./store";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/barlow-semi-condensed/latin-400.css";
import "@fontsource/barlow-semi-condensed/latin-500.css";
import "@fontsource/barlow-semi-condensed/latin-600.css";
import "@fontsource/barlow-semi-condensed/latin-700.css";
import "./styles.css";
import "./client-demo.css";
const route = (
  [
    "Terminal",
    "Gamma & Options",
    "Liquidity",
    "Order Flow",
    "Profile & DOM",
    "Intelligence",
  ] as Screen[]
).find(
  (name) =>
    name.toLowerCase().replace(/[^a-z]+/g, "-") ===
    window.location.hash.slice(1),
);
if (route) useMarket.getState().set({ screen: route });
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
