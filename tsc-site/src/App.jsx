import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import Layout from "./components/Layout";
import RouteErrorBoundary from "./components/RouteErrorBoundary";
import { ToastProvider } from "./components/Toast";
import { SiteProvider, useSite } from "./context/SiteContext";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Home from "./pages/Home";
import News from "./pages/News";
import Opportunities from "./pages/Opportunities";
import Services from "./pages/Services";
import DynamicCmsPage from "./pages/DynamicCmsPage";
import { PermissionGate } from "./admin/PermissionGate";

const AdminLogin = lazy(() => import("./admin/AdminLogin"));
const AdminLayout = lazy(() => import("./admin/AdminLayout"));
const AdminHome = lazy(() => import("./admin/AdminHome"));
const AdminPages = lazy(() => import("./admin/AdminPages"));
const AdminApplications = lazy(() => import("./admin/AdminApplications"));
const AdminMessages = lazy(() => import("./admin/AdminMessages"));
const AdminWhatsApp = lazy(() => import("./admin/AdminWhatsApp"));
const AdminMedia = lazy(() => import("./admin/AdminMedia"));
const AdminSettings = lazy(() => import("./admin/AdminSettings"));
const AdminUsers = lazy(() => import("./admin/AdminUsers"));
const HrHome = lazy(() => import("./hr/HrHome"));
const HrStaff = lazy(() => import("./hr/HrStaff"));
const HrTraining = lazy(() => import("./hr/HrTraining"));
const HrAbsences = lazy(() => import("./hr/HrAbsences"));
const HrTasks = lazy(() => import("./hr/HrTasks"));
const HrReports = lazy(() => import("./hr/HrReports"));

function AdminRouteFallback() {
  return (
    <div style={{ padding: "2rem", fontFamily: "system-ui" }}>Loading…</div>
  );
}

function PublicRoutes() {
  const { ready } = useSite();

  if (!ready) {
    return (
      <div style={{ padding: "2rem", fontFamily: "system-ui" }}>Loading…</div>
    );
  }

  return (
    <RouteErrorBoundary>
      <Routes>
        <Route
          path="/admin/login"
          element={
            <Suspense fallback={<AdminRouteFallback />}>
              <AdminLogin />
            </Suspense>
          }
        />
        <Route
          path="/admin"
          element={
            <Suspense fallback={<AdminRouteFallback />}>
              <AdminLayout />
            </Suspense>
          }
        >
          <Route
            index
            element={
              <Suspense fallback={<AdminRouteFallback />}>
                <AdminHome />
              </Suspense>
            }
          />
          <Route
            path="users"
            element={
              <PermissionGate module="users">
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminUsers />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="pages"
            element={
              <PermissionGate module="pages">
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminPages />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="settings"
            element={
              <PermissionGate module="settings">
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminSettings />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="media"
            element={
              <PermissionGate module="media">
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminMedia />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="whatsapp"
            element={
              <PermissionGate module="whatsapp">
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminWhatsApp />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="applications"
            element={
              <PermissionGate module="applications">
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminApplications />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="messages"
            element={
              <PermissionGate module="messages">
                <Suspense fallback={<AdminRouteFallback />}>
                  <AdminMessages />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="hr"
            element={
              <PermissionGate module="hr">
                <Suspense fallback={<AdminRouteFallback />}>
                  <HrHome />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="hr/staff"
            element={
              <PermissionGate module="hr">
                <Suspense fallback={<AdminRouteFallback />}>
                  <HrStaff />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="hr/training"
            element={
              <PermissionGate module="hr">
                <Suspense fallback={<AdminRouteFallback />}>
                  <HrTraining />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="hr/absences"
            element={
              <PermissionGate module="hr">
                <Suspense fallback={<AdminRouteFallback />}>
                  <HrAbsences />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="hr/tasks"
            element={
              <PermissionGate module="hr">
                <Suspense fallback={<AdminRouteFallback />}>
                  <HrTasks />
                </Suspense>
              </PermissionGate>
            }
          />
          <Route
            path="hr/reports"
            element={
              <PermissionGate module="hr">
                <Suspense fallback={<AdminRouteFallback />}>
                  <HrReports />
                </Suspense>
              </PermissionGate>
            }
          />
        </Route>

        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="services" element={<Services />} />
          <Route path="news" element={<News />} />
          <Route path="opportunities" element={<Opportunities />} />
          <Route path="contact" element={<Contact />} />
          <Route path="*" element={<DynamicCmsPage />} />
        </Route>
      </Routes>
    </RouteErrorBoundary>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <ToastProvider>
        <SiteProvider>
          <BrowserRouter>
            <PublicRoutes />
          </BrowserRouter>
        </SiteProvider>
      </ToastProvider>
    </HelmetProvider>
  );
}