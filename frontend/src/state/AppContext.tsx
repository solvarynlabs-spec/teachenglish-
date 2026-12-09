import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { fromServer, readProfile, toServerFields, writeProfile } from "../lib/profile";
import type { Agent, DiagnosticResult, LocalProfile, Option, User, SignupRole } from "../types";

type Catalog = { agents: Agent[]; domains: Option[]; audiences: Option[] };

type AppState = {
  ready: boolean;
  catalog: Catalog;
  catalogError: string;
  user: User | null;
  profile: LocalProfile | null;
  updateProfile: (patch: Partial<LocalProfile>) => LocalProfile;
  recordDiagnostic: (result: DiagnosticResult) => void;
  signIn: (email: string, password: string) => Promise<LocalProfile | null>;
  signUp: (email: string, password: string, displayName: string, role?: SignupRole) => Promise<LocalProfile | null>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Oublie l'utilisateur et le profil local (après suppression du compte). */
  forgetLocalSession: () => void;
  accountOpen: boolean;
  setAccountOpen: (open: boolean) => void;
  /** Onglet affiché à l'ouverture de la fenêtre de compte (invité). */
  accountTab: "login" | "register";
  openAccount: (tab?: "login" | "register") => void;
  domainLabel: (id?: string) => string;
  audienceLabel: (id?: string) => string;
};

const AppContext = createContext<AppState | null>(null);

const EMPTY_CATALOG: Catalog = { agents: [], domains: [], audiences: [] };

function warn(message: string) {
  return (error: unknown) => console.warn(message, error);
}

/** Après connexion : le serveur fait foi s'il a des données, sinon le profil invité y est importé. */
async function syncAccount(user: User, local: LocalProfile | null): Promise<LocalProfile | null> {
  const [server, diagnostics] = await Promise.all([api.profile(), api.diagnostics()]);
  if (server.domain || server.audience || diagnostics.length) {
    return fromServer(server, diagnostics, user.email);
  }
  if (local) {
    const fields = toServerFields(local);
    if (Object.keys(fields).length) await api.updateProfile(fields);
    if (local.diagnostic) await api.saveDiagnostic(local.diagnostic);
    return local;
  }
  return null;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [catalog, setCatalog] = useState<Catalog>(EMPTY_CATALOG);
  const [catalogError, setCatalogError] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<LocalProfile | null>(() => readProfile());
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountTab, setAccountTab] = useState<"login" | "register">("login");
  const openAccount = useCallback((tab: "login" | "register" = "login") => {
    setAccountTab(tab);
    setAccountOpen(true);
  }, []);

  const storeProfile = useCallback((next: LocalProfile | null) => {
    writeProfile(next);
    setProfile(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [agents, domains, audiences] = await Promise.all([api.agents(), api.domains(), api.audiences()]);
        if (!cancelled) setCatalog({ agents, domains, audiences });
      } catch {
        if (!cancelled) setCatalogError("Connexion au serveur impossible. Vérifiez que le backend tourne, puis rechargez.");
      }
      try {
        const me = await api.me();
        if (cancelled) return;
        setUser(me);
        const synced = await syncAccount(me, readProfile());
        if (!cancelled) storeProfile(synced);
      } catch {
        /* invité */
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storeProfile]);

  const updateProfile = useCallback(
    (patch: Partial<LocalProfile>) => {
      const next: LocalProfile = { ...(readProfile() ?? {}), ...patch, updatedAt: new Date().toISOString() };
      storeProfile(next);
      const fields = toServerFields(patch);
      if (user && Object.keys(fields).length) api.updateProfile(fields).catch(warn("Synchronisation du profil impossible"));
      return next;
    },
    [storeProfile, user]
  );

  const recordDiagnostic = useCallback(
    (result: DiagnosticResult) => {
      // Connecté : l'API du test a déjà enregistré le résultat (saved_id).
      if (user && !result.saved_id) api.saveDiagnostic(result).catch(warn("Enregistrement du diagnostic impossible"));
      updateProfile({ diagnostic: result, journeyStep: "roadmap" });
    },
    [updateProfile, user]
  );

  const afterAuth = useCallback(
    async (me: User) => {
      setUser(me);
      const synced = await syncAccount(me, readProfile());
      storeProfile(synced);
      return synced;
    },
    [storeProfile]
  );

  const signIn = useCallback(async (email: string, password: string) => afterAuth(await api.login(email, password)), [afterAuth]);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string, role: SignupRole = "etudiant") =>
      afterAuth(await api.register(email, password, displayName || readProfile()?.name || "", role)),
    [afterAuth]
  );

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      storeProfile(null); // appareil partagé : ne pas laisser le profil du compte
    }
  }, [storeProfile]);

  const forgetLocalSession = useCallback(() => {
    setUser(null);
    storeProfile(null);
  }, [storeProfile]);

  /** Recharge l'utilisateur (après vérification d'e-mail, changement de plan…). */
  const refreshUser = useCallback(async () => {
    try {
      setUser(await api.me());
    } catch {
      setUser(null);
    }
  }, []);

  const value = useMemo<AppState>(() => {
    const label = (options: Option[]) => (id?: string) => options.find((o) => o.id === id)?.label ?? id ?? "";
    return {
      ready,
      catalog,
      catalogError,
      user,
      profile,
      updateProfile,
      recordDiagnostic,
      signIn,
      signUp,
      signOut,
      refreshUser,
      forgetLocalSession,
      accountOpen,
      setAccountOpen,
      accountTab,
      openAccount,
      domainLabel: label(catalog.domains),
      audienceLabel: label(catalog.audiences),
    };
  }, [ready, catalog, catalogError, user, profile, updateProfile, recordDiagnostic, signIn, signUp, signOut, refreshUser, forgetLocalSession, accountOpen, accountTab, openAccount]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp doit être utilisé dans <AppProvider>.");
  return context;
}
