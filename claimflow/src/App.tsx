import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Bord } from "./pages/Bord";
import { BASIS } from "./lib/config";
import { ToastProvider } from "./state/Toast";
import { StoreProvider, useStore } from "./state/Store";
import { Layout } from "./components/Layout";
import { Splash } from "./components/Splash";
import { Login } from "./pages/Login";
import { Werkbak } from "./pages/Werkbak";
import { Claims } from "./pages/Claims";
import { ClaimDetail } from "./pages/ClaimDetail";
import { Bewerken } from "./pages/Bewerken";
import { NieuweClaim } from "./pages/NieuweClaim";
import { LeverancierDetail, Leveranciers } from "./pages/Leveranciers";
import { Rapportage } from "./pages/Rapportage";
import { Maandrapport } from "./pages/Maandrapport";
import { Uitbesteed } from "./pages/Uitbesteed";
import { Beheer } from "./pages/Beheer";
import { Prullenbak } from "./pages/Prullenbak";
import { Datums } from "./pages/Datums";
import { Frame } from "./pages/Frame";
import { Handleidingen } from "./pages/Handleidingen";
import { Werkplaats } from "./pages/Werkplaats";
import { NietGevonden } from "./pages/NietGevonden";
import { Notities } from "./pages/Notities";
import { Assistent } from "./pages/Assistent";

function AppRoutes() {
  const { rol, geladen } = useStore();
  return (
    <>
      <Splash klaar={!rol || geladen} kort={!!rol} />
      {!rol ? <Login /> : (
        <Routes>
          <Route path="vandaag" element={<Navigate to="/" replace />} />
          <Route path="logistiek" element={<Navigate to="/" replace />} />
          <Route element={<Layout />}>
            <Route index element={<Werkbak />} />
            <Route path="claims" element={<Claims />} />
            <Route path="claims/:id" element={<ClaimDetail />} />
            <Route path="claims/:id/bewerken" element={<Bewerken />} />
            <Route path="nieuw" element={<NieuweClaim />} />
            <Route path="bord" element={<Bord />} />
            <Route path="leveranciers" element={<Leveranciers />} />
            <Route path="leveranciers/:naam" element={<LeverancierDetail />} />
            <Route path="rapportage" element={<Rapportage />} />
            <Route path="rapport" element={<Maandrapport />} />
            <Route path="uitbesteed" element={<Uitbesteed />} />
            <Route path="beheer" element={<Beheer />} />
            <Route path="prullenbak" element={<Prullenbak />} />
            <Route path="datums" element={<Datums />} />
            <Route path="formulieren" element={<Werkplaats />} />
            <Route path="formulieren/:soort" element={<Werkplaats />} />
            <Route path="werkplaats" element={<Navigate to="/formulieren" replace />} />
            <Route path="onderdelen" element={<Navigate to="/" replace />} />
            <Route path="voorraad" element={<Navigate to="/" replace />} />
            <Route path="handleidingen" element={<Handleidingen />} />
            <Route path="frame" element={<Frame />} />
            <Route path="frame/:nr" element={<Frame />} />
            <Route path="notities" element={<Notities />} />
            <Route path="assistent" element={<Assistent />} />
            <Route path="*" element={<NietGevonden />} />
          </Route>
        </Routes>
      )}
    </>
  );
}

export function App() {
  return (
    <BrowserRouter basename={BASIS.replace(/\/$/, "") || undefined} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <StoreProvider>
          <AppRoutes />
        </StoreProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
