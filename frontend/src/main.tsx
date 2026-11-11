import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { useLang } from "./i18n";
import { AppProvider } from "./state/AppContext";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/training.css";
import "./styles/saas.css";
import "./styles/shell.css";
import "./styles/dashboard.css";
import "./styles/marketing.css";
import "./styles/pages.css";
import "./styles/courses.css";
import "./styles/campus.css";
import "./styles/srs-theme.css";
import "./styles/tools.css";
import "./styles/level-test.css";

/** Réaffiche toute l'application quand la langue change (l'état des pages est conservé). */
function LocalizedApp() {
  useLang();
  return <App />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <LocalizedApp />
      </AppProvider>
    </BrowserRouter>
  </StrictMode>
);
