import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AccountDialog } from "./components/AccountDialog";
import { JoinPage, ResetPasswordPage, VerifyEmailPage } from "./pages/AccountPages";
import { AdminPage } from "./pages/Admin";
import { DiagnosticPage } from "./pages/Diagnostic";
import { OrganizationPage } from "./pages/Organization";
import { PrivacyPage } from "./pages/Privacy";
import { LandingPage } from "./pages/Landing";
import { OnboardingPage } from "./pages/Onboarding";
import { RoadmapPage } from "./pages/Roadmap";
import { TrainingPage } from "./pages/Training";
import { useApp } from "./state/AppContext";

const TITLES: Record<string, string> = {
  "/": "Anglais pédagogique universitaire",
  "/profil": "Votre profil",
  "/diagnostic": "Test de positionnement",
  "/feuille-de-route": "Feuille de route",
  "/formation": "Espace de formation",
  "/etablissement": "Établissement",
  "/admin": "Administration",
  "/confidentialite": "Politique de confidentialité",
  "/verifier-email": "Confirmation de l’adresse e-mail",
  "/reinitialiser-mot-de-passe": "Nouveau mot de passe",
};

export function App() {
  const { catalogError } = useApp();
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = `TeachInEnglish — ${TITLES[pathname] ?? "Anglais pédagogique"}`;
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <>
      <a href="#main" className="skip-link">
        Aller au contenu
      </a>
      {catalogError && (
        <div className="global-alert" role="alert">
          {catalogError}
        </div>
      )}
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/profil" element={<OnboardingPage />} />
        <Route path="/diagnostic" element={<DiagnosticPage />} />
        <Route path="/feuille-de-route" element={<RoadmapPage />} />
        <Route path="/formation" element={<TrainingPage />} />
        <Route path="/etablissement" element={<OrganizationPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/confidentialite" element={<PrivacyPage />} />
        <Route path="/verifier-email" element={<VerifyEmailPage />} />
        <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} />
        <Route path="/rejoindre/:token" element={<JoinPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <AccountDialog />
    </>
  );
}
