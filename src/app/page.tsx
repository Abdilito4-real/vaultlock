"use client";

import { AuthProvider, useAuth } from "./(context)/auth-provider";
import { VaultProvider, useVault } from "./(context)/vault-provider";
import AuthScreen from "./(components)/auth-screen";
import LockScreen from "./(components)/lock-screen";
import MainView from "./(components)/main-view";
import InstallAppButton from "./(components)/install-app-button";
import DialogBodyFix from "./(components)/dialog-body-fix";
import { Loader2 } from "lucide-react";

function VaultGate() {
  const { isLocked } = useVault();
  return isLocked ? <LockScreen /> : <MainView />;
}

function AppContent() {
  const { isConfigured, loading, session, showAuthScreen, dismissAuthScreen } = useAuth();

  if (loading) {
    return <Loader2 className="h-6 w-6 animate-spin text-primary" />;
  }

  if (isConfigured && !session && showAuthScreen) {
    return <AuthScreen onSkip={dismissAuthScreen} />;
  }

  return <VaultGate />;
}

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-3 sm:p-4">
      <AuthProvider>
        <VaultProvider>
          <AppContent />
        </VaultProvider>
      </AuthProvider>
      <InstallAppButton />
      <DialogBodyFix />
    </div>
  );
}
