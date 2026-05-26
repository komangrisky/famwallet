import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ClerkProvider, SignIn, SignUp, useAuth, useClerk } from "@clerk/react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { createContext, useContext, useEffect, useRef } from "react";
import { queryClient } from "@/lib/queryClient";
import NotFound from "@/pages/not-found";
import { useGetMyProfile, getGetMyProfileQueryKey } from "@workspace/api-client-react";
import type { UserProfile } from "@workspace/api-client-react";

import Landing from "@/pages/Landing";
import Dashboard from "@/pages/Dashboard";
import Transactions from "@/pages/Transactions";
import AIInput from "@/pages/AIInput";
import Budgets from "@/pages/Budgets";
import Family from "@/pages/Family";
import Settings from "@/pages/Settings";
import Onboarding from "@/pages/Onboarding";
import Report from "@/pages/Report";
import { AppLayout } from "@/components/layout/AppLayout";

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string;
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL as string;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const ProfileContext = createContext<{
  profile: UserProfile | undefined;
  isLoading: boolean;
  hasProfile: boolean;
}>({ profile: undefined, isLoading: true, hasProfile: false });

function useProfile() {
  return useContext(ProfileContext);
}

function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { userId, isLoaded } = useAuth();

  const { data: profile, isLoading } = useGetMyProfile({
    query: {
      enabled: isLoaded && !!userId,
      retry: false,
      staleTime: 60_000,
      gcTime: Infinity,
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      queryKey: getGetMyProfileQueryKey(),
    }
  });

  return (
    <ProfileContext.Provider value={{
      profile,
      isLoading: !isLoaded || (!!userId && isLoading),
      hasProfile: !!profile,
    }}>
      {children}
    </ProfileContext.Provider>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }: { user?: { id: string } | null }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== null &&
        prevUserIdRef.current !== userId
      ) {
        qc.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Memuat...</div>;
  }

  if (!isSignedIn) {
    return <Redirect to="/sign-in" />;
  }

  return <>{children}</>;
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { profile, isLoading, hasProfile } = useProfile();
  const [location] = useLocation();

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Memuat...</div>;
  }

  if (!hasProfile && location !== "/onboarding") {
    return <Redirect to="/onboarding" />;
  }

  if (hasProfile && location === "/onboarding") {
    return <Redirect to="/dashboard" />;
  }

  return (
    <AppLayout>
      <Component />
    </AppLayout>
  );
}

function HomeRedirect() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Memuat...</div>;
  }

  if (isSignedIn) {
    return <Redirect to="/dashboard" />;
  }

  return <Landing />;
}

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-12">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-12">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </div>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      routerPush={(to: string) => setLocation(stripBase(to))}
      routerReplace={(to: string) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <ProfileProvider>
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />

            <Route path="/onboarding">
              <AuthGuard>
                <ProtectedRoute component={Onboarding} />
              </AuthGuard>
            </Route>

            <Route path="/dashboard">
              <AuthGuard><ProtectedRoute component={Dashboard} /></AuthGuard>
            </Route>

            <Route path="/transactions">
              <AuthGuard><ProtectedRoute component={Transactions} /></AuthGuard>
            </Route>

            <Route path="/ai-input">
              <AuthGuard><ProtectedRoute component={AIInput} /></AuthGuard>
            </Route>

            <Route path="/budgets">
              <AuthGuard><ProtectedRoute component={Budgets} /></AuthGuard>
            </Route>

            <Route path="/family">
              <AuthGuard><ProtectedRoute component={Family} /></AuthGuard>
            </Route>

            <Route path="/report">
              <AuthGuard><ProtectedRoute component={Report} /></AuthGuard>
            </Route>

            <Route path="/settings">
              <AuthGuard><ProtectedRoute component={Settings} /></AuthGuard>
            </Route>

            <Route component={NotFound} />
          </Switch>
        </ProfileProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <TooltipProvider>
      <WouterRouter base={basePath}>
        <ClerkProviderWithRoutes />
      </WouterRouter>
      <Toaster />
    </TooltipProvider>
  );
}

export default App;
