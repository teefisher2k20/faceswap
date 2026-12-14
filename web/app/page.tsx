import { Suspense } from "react";
import { connection } from "next/server";
import { getBackendConfig } from "@/lib/backend";
import { SiteHeader } from "@/components/site-header";
import { SwapDemo } from "@/components/swap-demo";
import { BackendContract } from "@/components/backend-contract";
import { SiteFooter } from "@/components/site-footer";

async function LiveDemo() {
  await connection();
  const backendConfigured = getBackendConfig() !== null;
  return (
    <>
      <SiteHeader backendConfigured={backendConfigured} />
      <SwapDemo backendConfigured={backendConfigured} />
    </>
  );
}

export default function Home() {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <Suspense fallback={<div className="h-16 border-b border-border" aria-hidden="true" />}>
        <LiveDemo />
      </Suspense>
      <BackendContract />
      <SiteFooter />
    </div>
  );
}
