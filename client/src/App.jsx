import React from "react";
import { ThemeProvider } from "./theme/ThemeContext.jsx";
import { Routes, Route } from "react-router-dom";
import { Background3D } from "./components/Background3D.jsx";
import { PublicLayout } from "./components/PublicLayout.jsx";
import { AppLayout } from "./components/AppLayout.jsx";
import { ProtectedRoute, PublicOnlyRoute } from "./components/RouteGuards.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { RegisterPage } from "./pages/RegisterPage.jsx";
import { HomePage } from "./pages/HomePage.jsx";
import { FeaturesPage } from "./pages/FeaturesPage.jsx";
import { AboutPage } from "./pages/AboutPage.jsx";
import { PrivacyPolicyPage } from "./pages/PrivacyPolicyPage.jsx";
import { TermsPage } from "./pages/TermsPage.jsx";
import { DashboardPage } from "./pages/DashboardPage.jsx";
import { NewScanPage } from "./pages/NewScanPage.jsx";
import { ScanStatusPage } from "./pages/ScanStatusPage.jsx";
import { ScanResultsPage } from "./pages/ScanResultsPage.jsx";
import { HistoryPage } from "./pages/HistoryPage.jsx";
import { SettingsPage } from "./pages/SettingsPage.jsx";
import { NotFoundPage } from "./pages/NotFoundPage.jsx";

function AppRoutes() {
  return (
    <>
      <Background3D />
      <div className="relative z-10 min-h-screen">
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms-and-conditions" element={<TermsPage />} />
          </Route>
          <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
          <Route path="/register" element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />

          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/scan" element={<NewScanPage />} />
            <Route path="/scans/:scanId" element={<ScanStatusPage />} />
            <Route path="/scans/:scanId/results" element={<ScanResultsPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AppRoutes />
    </ThemeProvider>
  );
}
