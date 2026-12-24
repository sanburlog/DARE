import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider, useTheme } from "@/lib/theme";
import ProtectedLayout from "@/components/Shell";
import TodayPage from "@/pages/Today";
import DaresPage from "@/pages/Dares";
import FeedPage from "@/pages/Feed";
import RanksPage from "@/pages/Ranks";
import YouPage from "@/pages/You";
import AdminPage from "@/pages/Admin";
import NotFoundPage from "@/pages/NotFound";
import LoginPage from "@/pages/auth/Login";
import RegisterPage from "@/pages/auth/Register";
import ForgotPasswordPage from "@/pages/auth/ForgotPassword";
import ResetPasswordPage from "@/pages/auth/ResetPassword";
import MfaPage from "@/pages/auth/Mfa";

function AppToaster() {
  const { theme } = useTheme();
  return (
    <Toaster
      theme={theme}
      position="top-center"
      offset={16}
      gap={8}
      toastOptions={{
        classNames: {
          toast: "glass !rounded-2xl !border-foreground/10 !text-foreground !font-sans",
          title: "!text-[13.5px] !font-medium",
          description: "!text-muted-foreground !text-[12.5px]",
        },
      }}
    />
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          {/* Auth pages are client-rendered; none of them are prerendered. */}
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/mfa" element={<MfaPage />} />

            {/* Pathless authenticated layout: Shell around the game pages. */}
            <Route element={<ProtectedLayout />}>
              <Route path="/" element={<TodayPage />} />
              <Route path="/dares" element={<DaresPage />} />
              <Route path="/feed" element={<FeedPage />} />
              <Route path="/ranks" element={<RanksPage />} />
              <Route path="/you" element={<YouPage />} />
              <Route path="/admin" element={<AdminPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <AppToaster />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
