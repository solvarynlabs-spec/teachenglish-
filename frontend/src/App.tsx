import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AccountDialog } from "./components/AccountDialog";
import { JoinPage, PaymentReturnPage, ResetPasswordPage, VerifyEmailPage } from "./pages/AccountPages";
import { AdminPage } from "./pages/Admin";
import { CourseDetailPage, CoursesPage, LessonPage } from "./pages/Courses";
import { DashboardPage } from "./pages/Dashboard";
import { DiagnosticPage } from "./pages/Diagnostic";
import { CalendarPage } from "./pages/Calendar";
import { LivePage } from "./pages/Live";
import { RoomPage } from "./pages/Room";
import { LibraryPage, ToolsPage } from "./pages/Hub";
import { LandingPage } from "./pages/Landing";
import { MessagesPage } from "./pages/Messages";
import { OnboardingPage } from "./pages/Onboarding";
import { OrganizationPage } from "./pages/Organization";
import { PrivacyPage } from "./pages/Privacy";
import { TermsPage } from "./pages/Terms";
import { RoadmapPage } from "./pages/Roadmap";
import { SettingsPage } from "./pages/Settings";
import { AboutPage } from "./pages/About";
import { TrainingPage } from "./pages/Training";
import { WritingPage } from "./pages/Writing";
import { tr, useLang } from "./i18n";
import { useApp } from "./state/AppContext";

const TITLES: Record<string, string> = {
  "/": "Anglais pédagogique universitaire",
  "/tableau-de-bord": "Tableau de bord",
  "/cours": "Mes cours",
  "/outils-ia": "Outils IA",
  "/test-de-niveau": "Test de niveau",
  "/bibliotheque": "Bibliothèque terminologique",
  "/messagerie": "Messagerie",
  "/calendrier": "Calendrier",
  "/cours-en-ligne": "Cours en ligne",
  "/mon-universite": "Mon université",
  "/parametres": "Paramètres",
  "/a-propos": "À propos",
  "/profil": "Votre profil",
  "/diagnostic": "Test de positionnement",
  "/feuille-de-route": "Feuille de route",
  "/formation": "Espace de formation",
  "/correction": "Correction de texte",
  "/admin": "Administration",
  "/confidentialite": "Politique de confidentialité",
  "/conditions": "Conditions d’utilisation",
  "/verifier-email": "Confirmation de l’adresse e-mail",
  "/reinitialiser-mot-de-passe": "Nouveau mot de passe",
};

/** « Test de niveau » : la feuille de route si un diagnostic existe, sinon le test. */
function LevelTestRoute() {
  const { profile } = useApp();
  return <Navigate to={profile?.diagnostic ? "/feuille-de-route" : profile?.domain ? "/diagnostic" : "/profil"} replace />;
}

export function App() {
  const { catalogError } = useApp();
  const { pathname } = useLocation();

  const lang = useLang();

  useEffect(() => {
    const title = TITLES[pathname] ?? (pathname.startsWith("/cours/") ? "Mes cours" : "Anglais pédagogique");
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
        <Route path="/a-propos" element={<AboutPage />} />
        <Route path="/tableau-de-bord" element={<DashboardPage />} />
        <Route path="/cours" element={<CoursesPage />} />
        <Route path="/cours/:courseId" element={<CourseDetailPage />} />
        <Route path="/cours/:courseId/:lessonId" element={<LessonPage />} />
        <Route path="/outils-ia" element={<ToolsPage />} />
        <Route path="/test-de-niveau" element={<LevelTestRoute />} />
        <Route path="/bibliotheque" element={<LibraryPage />} />
        <Route path="/messagerie" element={<MessagesPage />} />
        <Route path="/calendrier" element={<CalendarPage />} />
        <Route path="/cours-en-ligne" element={<LivePage />} />
        <Route path="/cours-en-ligne/:sessionId/salle" element={<RoomPage />} />
        <Route path="/mon-universite" element={<OrganizationPage />} />
        <Route path="/etablissement" element={<Navigate to="/mon-universite" replace />} />
        <Route path="/parametres" element={<SettingsPage />} />
        <Route path="/profil" element={<OnboardingPage />} />
        <Route path="/diagnostic" element={<DiagnosticPage />} />
        <Route path="/feuille-de-route" element={<RoadmapPage />} />
        <Route path="/formation" element={<TrainingPage />} />
        <Route path="/correction" element={<WritingPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/confidentialite" element={<PrivacyPage />} />
        <Route path="/conditions" element={<TermsPage />} />
        <Route path="/verifier-email" element={<VerifyEmailPage />} />
        <Route path="/paiement/retour" element={<PaymentReturnPage />} />
        <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} />
        <Route path="/rejoindre/:token" element={<JoinPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <AccountDialog />
    </>
  );
}
