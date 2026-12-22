"use client";

import { useSyncExternalStore } from "react";

const subscribe = (cb: () => void) => {
  addEventListener("online", cb);
  addEventListener("offline", cb);
  return () => { removeEventListener("online", cb); removeEventListener("offline", cb); };
};

/** Speaks up only when the phone has no connection, because a log sent then would be lost. */
export function OfflineNotice() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return <p role="status" className="bg-[#f3d27a] px-4 py-2.5 text-base text-brand-950"><strong>No connection.</strong> Logs cannot be sent until you are back online.</p>;
}
