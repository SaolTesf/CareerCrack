import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createQueryClient } from "../api/queryClient";
import { useAuth } from "../features/auth/AuthContext";

// Each sign-in gets a data cache of its own, and the one before is emptied. A request that is still on its way
// for the last user can only ever write into the cache that was thrown away.
export const SessionQueries = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const owner = user?.id ?? null;
  const [session, setSession] = useState(() => ({
    owner,
    client: createQueryClient(),
  }));
  if (session.owner !== owner) {
    setSession({ owner, client: createQueryClient() });
  }

  const inUse = useRef(session.client);
  useEffect(() => {
    if (inUse.current === session.client) return;
    inUse.current.clear();
    inUse.current = session.client;
  }, [session.client]);

  return (
    <QueryClientProvider client={session.client}>
      {children}
    </QueryClientProvider>
  );
};
