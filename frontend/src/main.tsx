import React, { Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { applyTheme, getInitialTheme } from "./hooks/useTheme";
import "./i18n";
import "./styles.css";
import "./theme.css";
import { ToastProvider } from "./components/ToastProvider";
import DevComponents from "./dev/DevComponents";

const HistoryPage = lazy(() => import("./pages/HistoryPage"));

const isDevCatalogue =
  import.meta.env.DEV && window.location.pathname === "/dev-components";
const isHistoryPage = window.location.pathname === "/history";

applyTheme(getInitialTheme());

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ToastProvider>
      {isDevCatalogue ? (
        <DevComponents />
      ) : isHistoryPage ? (
        <Suspense
          fallback={
            <div className="flex items-center justify-center p-8" role="status" aria-label="Loading">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600" />
            </div>
          }
        >
          <HistoryPage />
        </Suspense>
      ) : (
        <App />
      )}
    </ToastProvider>
  </React.StrictMode>,
);
