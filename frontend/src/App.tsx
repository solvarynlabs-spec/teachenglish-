import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AccountDialog } from "./components/AccountDialog";
import { JoinPage, ResetPasswordPage, VerifyEmailPage } from "./pages/AccountPages";
import { AdminPage } from "./pages/Admin";
import { CourseDetailPage, CoursesPage, LessonPage } from "./pages/Courses";
import { DashboardPage } from "./pages/Dashboard";
import { DiagnosticPage } from "./pages/Diagnostic";
import { IeltsHubPage } from "./pages/Ielts";
import { IeltsAgentPage } from "./pages/IeltsAgent";
import { IeltsTestPage } from "./pages/IeltsTest";
import { CalendarPage } from "./pages/Calendar";
import { LibraryPage, ToolsPage, UpcomingPage } from "./pages/Hub";
import { LandingPage } from "./pages/Landing";
import { MessagesPage } from "./pages/Messages";
import { OnboardingPage } from "./pages/Onboarding";
import { OrganizationPage } from "./pages/Organization";
import { PrivacyPage } from "./pages/Privacy";
import { RoadmapPage } from "./pages/Roadmap";
import { SettingsPage } from "./pages/Settings";
import { TrainingPage } from "./pages/Training";
import { tr, useLang } from "./i18n";
import { useApp } from "./state/AppContext";

const TITLES: Record<string, string> = {
  "/": "Préparation IELTS avec agents IA",
  "/ielts": "Mon espace IELTS",
  "/ielts/test": "Test de niveau IELTS",
  "/ielts/listening": "Agent Listening",
  "/ielts/reading": "Agent Reading",
  "/ielts/writing": "Agent Writing",
  "/ielts/speaking": "Agent Speaking",
  "/tableau-de-bord": "Tableau de bord",
  "/cours": "Mes cours",
  "/outils-ia": "Outils IA",
  "/test-de-niveau": "Test de niveau",
  "/bibliotheque": "Bibliothèque terminologique",
  "/certifications": "Mes certifications",
  "/messagerie": "Messagerie",
  "/calendrier": "Calendrier",
  "/mon-universite": "Mon université",
  "/parametres": "Paramètres",
  "/profil": "Votre profil",
  "/diagnostic": "Test de positionnement",
  "/feuille-de-route": "Feuille de route",
  "/formation": "Espace de formation",
  "/admin": "Administration",
  "/confidentialite": "Politique de confidentialité",
  "/verifier-email": "Confirmation de l’adresse e-mail",
  "/reinitialiser-mot-de-passe": "Nouveau mot de passe",
};

export function App() {
  const { catalogError } = useApp();
  const { pathname } = useLocation();

  const lang = useLang();

  useEffect(() => {
    const title = TITLES[pathname] ?? (pathname.startsWith("/cours/") ? "Mes cours" : "Préparation IELTS");
    document.title = `TeachInEnglish — ${tr(title)}`;
  }, [pathname, lang]);

  useEffect(() => {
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
        <Route path="/tableau-de-bord" element={<DashboardPage />} />
        <Route path="/cours" element={<CoursesPage />} />
        <Route path="/cours/:courseId" element={<CourseDetailPage />} />
        <Route path="/cours/:courseId/:lessonId" element={<LessonPage />} />
        <Route path="/outils-ia" element={<ToolsPage />} />
        <Route path="/ielts" element={<IeltsHubPage />} />
        <Route path="/ielts/test" element={<IeltsTestPage />} />
        <Route path="/ielts/:skill" element={<IeltsAgentPage />} />
        <Route path="/test-de-niveau" element={<Navigate to="/ielts/test" replace />} />
        <Route path="/bibliotheque" element={<LibraryPage />} />
        <Route path="/certifications" element={<UpcomingPage id="certifications" />} />
        <Route path="/messagerie" element={<MessagesPage />} />
        <Route path="/calendrier" element={<CalendarPage />} />
        <Route path="/mon-universite" element={<OrganizationPage />} />
        <Route path="/etablissement" element={<Navigate to="/mon-universite" replace />} />
        <Route path="/parametres" element={<SettingsPage />} />
        <Route path="/profil" element={<OnboardingPage />} />
        <Route path="/diagnostic" element={<DiagnosticPage />} />
        <Route path="/feuille-de-route" element={<RoadmapPage />} />
        <Route path="/formation" element={<TrainingPage />} />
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
