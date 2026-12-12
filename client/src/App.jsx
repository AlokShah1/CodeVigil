import React from "react";
import { ThemeProvider } from "./theme/ThemeContext.jsx";
import { Routes, Route } from "react-router-dom";
import { Background3D } from "./components/Background3D.jsx";
import { AppLayout } from "./components/AppLayout.jsx";
import { ProtectedRoute, PublicOnlyRoute } from "./components/RouteGuards.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { RegisterPage } from "./pages/RegisterPage.jsx";
import { HomePage } from "./pages/HomePage.jsx";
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
      <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/features" element={<HomePage initialSection="features" />} />
      <Route path="/about" element={<HomePage initialSection="about" />} />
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
