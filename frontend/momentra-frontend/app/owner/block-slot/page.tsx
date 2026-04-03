"use client";

import { Suspense } from "react";
import OwnerBlockSlotClient from "./OwnerBlockSlotClient";

export default function OwnerBlockSlotPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-zinc-100 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-[#D4AF37] border-t-transparent"></div>
          <p className="text-zinc-600 mt-4">Loading block slot page...</p>
        </div>
      </div>
    }>
      <OwnerBlockSlotClient />
    </Suspense>
  );
}