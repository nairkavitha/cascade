import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import AppShell from "./components/AppShell";
import Home from "./pages/Home";
import Plans from "./pages/Plans";
import PlanPage from "./pages/PlanPage";
import Metrics from "./pages/Metrics";
import Alignment from "./pages/Alignment";
import StrategyModel from "./pages/StrategyModel";
import Requests from "./pages/Requests";
import Integrations from "./pages/Integrations";
import Reports from "./pages/Reports";
import Tapestry from "./pages/Tapestry";
import Admin from "./pages/Admin";

const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 30000 } } });

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Home />} />
            <Route path="/plans" element={<Plans />} />
            <Route path="/plans/:id" element={<PlanPage />} />
            <Route path="/metrics" element={<Metrics />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/reports/:id" element={<Reports />} />
            <Route path="/tapestry" element={<Tapestry />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/requests" element={<Requests />} />
            <Route path="/integrations" element={<Integrations />} />
            <Route path="/insights" element={<Alignment />} />
            <Route path="/model" element={<StrategyModel />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
