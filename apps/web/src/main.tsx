import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { healthSchema } from "@bg/contracts";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/vazirmatn";
import { App } from "./app/App";
import { Badge, Button, Surface } from "./ui/primitives";
import { formatNumber } from "./ui/format";
import "./style.css";

function LocalStatus() {
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ["health"],
    queryFn: async () => {
      const response = await fetch("/api/v1/health", { cache: "no-store" });
      if (!response.ok) throw new Error("Local API unavailable");
      return healthSchema.parse(await response.json());
    },
    retry: 1,
  });
  return <Surface className="local-status">
    <div className="local-status-heading"><h2>وضعیت محیط توسعه</h2><Badge tone={isError ? "danger" : data ? "success" : "neutral"}>{isError ? "قطع" : data ? "متصل" : "در حال بررسی"}</Badge></div>
    <div role="status">{isError ? "اتصال برقرار نشد" : data
      ? <>{formatNumber(data.games)} بازی · {formatNumber(data.gatherings)} قرار آزمایشی</>
      : "در حال بررسی اتصال…"}</div>
    <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>بررسی دوباره</Button>
  </Surface>;
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}><BrowserRouter><App status={<LocalStatus />} /></BrowserRouter></QueryClientProvider>
);
