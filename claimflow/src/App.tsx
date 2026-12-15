import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { BASIS } from "./lib/config";
import { ToastProvider } from "./state/Toast";
import { StoreProvider, useStore } from "./state/Store";
import { Layout } from "./components/Layout";
import { Splash } from "./components/Splash";
import { Login } from "./pages/Login";
import { Werkbak } from "./pages/Werkbak";
import { Claims } from "./pages/Claims";
import { NietGevonden } from "./pages/NietGevonden";

const laad = {
  Bord: () => import("./pages/Bord"),
  ClaimDetail: () => import("./pages/ClaimDetail"),
  Bewerken: () => import("./pages/Bewerken"),
  NieuweClaim: () => import("./pages/NieuweClaim"),
  Rapportage: () => import("./pages/Rapportage"),
  Monteurs: () => import("./pages/Monteurs"),
  Maandrapport: () => import("./pages/Maandrapport"),
  Uitbesteed: () => import("./pages/Uitbesteed"),
  Beheer: () => import("./pages/Beheer"),
  Prullenbak: () => import("./pages/Prullenbak"),
  Datums: () => import("./pages/Datums"),
  Werkplaats: () => import("./pages/Werkplaats"),
  Bordje: () => import("./pages/Bordje"),
  Assistent: () => import("./pages/Assistent"),
  Leveranciers: () => import("./pages/Leveranciers"),
};
const Bordje = lazy(() => laad.Bordje().then((m) => ({ default: m.Bordje })));
const Bord = lazy(() => laad.Bord().then((m) => ({ default: m.Bord })));
const ClaimDetail = lazy(() => laad.ClaimDetail().then((m) => ({ default: m.ClaimDetail })));
const Bewerken = lazy(() => laad.Bewerken().then((m) => ({ default: m.Bewerken })));
const NieuweClaim = lazy(() => laad.NieuweClaim().then((m) => ({ default: m.NieuweClaim })));
const Rapportage = lazy(() => laad.Rapportage().then((m) => ({ default: m.Rapportage })));
const Monteurs = lazy(() => laad.Monteurs().then((m) => ({ default: m.Monteurs })));
const Maandrapport = lazy(() => laad.Maandrapport().then((m) => ({ default: m.Maandrapport })));
const Uitbesteed = lazy(() => laad.Uitbesteed().then((m) => ({ default: m.Uitbesteed })));
const Beheer = lazy(() => laad.Beheer().then((m) => ({ default: m.Beheer })));
const Prullenbak = lazy(() => laad.Prullenbak().then((m) => ({ default: m.Prullenbak })));
const Datums = lazy(() => laad.Datums().then((m) => ({ default: m.Datums })));
const Werkplaats = lazy(() => laad.Werkplaats().then((m) => ({ default: m.Werkplaats })));
const Assistent = lazy(() => laad.Assistent().then((m) => ({ default: m.Assistent })));
const Leveranciers = lazy(() => laad.Leveranciers().then((m) => ({ default: m.Leveranciers })));
const LeverancierDetail = lazy(() => laad.Leveranciers().then((m) => ({ default: m.LeverancierDetail })));
/** after the first screen is shown, fetch the other pages quietly so opening them is instant */
if (typeof window !== "undefined") {
  const vooruit = () => Object.values(laad).forEach((f) => void f().catch(() => undefined));
  window.addEventListener("load", () => ("requestIdleCallback" in window ? (window as Window & { requestIdleCallback: (f: () => void) => void }).requestIdleCallback(vooruit) : setTimeout(vooruit, 1500)), { once: true });
}

function AppRoutes() {
  const { rol, geladen } = useStore();
  return (
    <>
      <Splash klaar={!rol || geladen} kort={!!rol} />
      {!rol ? <Login /> : (
        <Suspense fallback={null}>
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
            <Route path="monteurs" element={<Monteurs />} />
            <Route path="rapport" element={<Maandrapport />} />
            <Route path="uitbesteed" element={<Uitbesteed />} />
            <Route path="beheer" element={<Beheer />} />
            <Route path="prullenbak" element={<Prullenbak />} />
            <Route path="datums" element={<Datums />} />
            <Route path="formulieren" element={<Werkplaats />} />
            <Route path="formulieren/bordje" element={<Bordje />} />
            <Route path="formulieren/:soort" element={<Werkplaats />} />
            <Route path="werkplaats" element={<Navigate to="/formulieren" replace />} />
            <Route path="onderdelen" element={<Navigate to="/" replace />} />
            <Route path="voorraad" element={<Navigate to="/" replace />} />
            <Route path="handleidingen" element={<Navigate to="/" replace />} />
            <Route path="frame" element={<Navigate to="/" replace />} />
            <Route path="frame/:nr" element={<Navigate to="/" replace />} />
            <Route path="notities" element={<Navigate to="/" replace />} />
            <Route path="assistent" element={<Assistent />} />
            <Route path="*" element={<NietGevonden />} />
          </Route>
        </Routes>
        </Suspense>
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
