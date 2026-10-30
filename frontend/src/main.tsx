import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { MotionRoot } from "./components/ui/motion";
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
import "./styles/ui.css";
import "./styles/journey.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <MotionRoot>
          <App />
        </MotionRoot>
      </AppProvider>
    </BrowserRouter>
  </StrictMode>
);
