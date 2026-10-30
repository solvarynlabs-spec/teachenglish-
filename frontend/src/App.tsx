import { lazy, Suspense, useEffect, type ComponentType } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AccountDialog } from "./components/AccountDialog";
import { useApp } from "./state/AppContext";

/** Pages chargées à la demande : chaque route n'embarque que son propre code. */
const page = <K extends string>(load: () => Promise<Record<K, ComponentType<any>>>, name: K) =>
  lazy(() => load().then((mod) => ({ default: mod[name] })));

const JoinPage = page(() => import("./pages/AccountPages"), "JoinPage");
const ResetPasswordPage = page(() => import("./pages/AccountPages"), "ResetPasswordPage");
const VerifyEmailPage = page(() => import("./pages/AccountPages"), "VerifyEmailPage");
const AdminPage = page(() => import("./pages/Admin"), "AdminPage");
const CoursesPage = page(() => import("./pages/Courses"), "CoursesPage");
const CourseDetailPage = page(() => import("./pages/Courses"), "CourseDetailPage");
const LessonPage = page(() => import("./pages/Courses"), "LessonPage");
const DashboardPage = page(() => import("./pages/Dashboard"), "DashboardPage");
const DiagnosticPage = page(() => import("./pages/Diagnostic"), "DiagnosticPage");
const LibraryPage = page(() => import("./pages/Hub"), "LibraryPage");
const ToolsPage = page(() => import("./pages/Hub"), "ToolsPage");
const UpcomingPage = page(() => import("./pages/Hub"), "UpcomingPage");
const LandingPage = page(() => import("./pages/Landing"), "LandingPage");
const OnboardingPage = page(() => import("./pages/Onboarding"), "OnboardingPage");
const OrganizationPage = page(() => import("./pages/Organization"), "OrganizationPage");
const PrivacyPage = page(() => import("./pages/Privacy"), "PrivacyPage");
const RoadmapPage = page(() => import("./pages/Roadmap"), "RoadmapPage");
const SettingsPage = page(() => import("./pages/Settings"), "SettingsPage");
const TrainingPage = page(() => import("./pages/Training"), "TrainingPage");

const TITLES: Record<string, string> = {
  "/": "Anglais pédagogique universitaire",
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

/** « Test de niveau » : la feuille de route si un diagnostic existe, sinon le test. */
function LevelTestRoute() {
  const { profile } = useApp();
  return <Navigate to={profile?.diagnostic ? "/feuille-de-route" : profile?.domain ? "/diagnostic" : "/profil"} replace />;
}

export function App() {
  const { catalogError } = useApp();
  const { pathname } = useLocation();

  useEffect(() => {
    const title = TITLES[pathname] ?? (pathname.startsWith("/cours/") ? "Mes cours" : "Anglais pédagogique");
    document.title = `TeachInEnglish — ${title}`;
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
      <Suspense fallback={<div className="route-loading" role="status" aria-label="Chargement" />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/tableau-de-bord" element={<DashboardPage />} />
          <Route path="/cours" element={<CoursesPage />} />
          <Route path="/cours/:courseId" element={<CourseDetailPage />} />
          <Route path="/cours/:courseId/:lessonId" element={<LessonPage />} />
          <Route path="/outils-ia" element={<ToolsPage />} />
          <Route path="/test-de-niveau" element={<LevelTestRoute />} />
          <Route path="/bibliotheque" element={<LibraryPage />} />
          <Route path="/certifications" element={<UpcomingPage id="certifications" />} />
          <Route path="/messagerie" element={<UpcomingPage id="messagerie" />} />
          <Route path="/calendrier" element={<UpcomingPage id="calendrier" />} />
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
      </Suspense>
      <AccountDialog />
    </>
  );
}
