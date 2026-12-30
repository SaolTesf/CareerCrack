// @vitest-environment jsdom
import { useQueryClient } from "@tanstack/react-query";
import { act, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { AuthProvider, useAuth } from "../features/auth/AuthContext";
import { fakeApi, reply, sam, signIn } from "../test/flows";
import { SessionQueries } from "./SessionQueries";

// the next person on this computer must never be shown what the last one had on screen
it("gives each sign-in a data cache of its own and empties the one before", async () => {
  signIn();
  fakeApi({
    "POST /auth/logout": reply(204),
    "POST /auth/login": { token: "other", user: { ...sam, id: 2 } },
  });
  let auth;
  let client;
  const Probe = () => {
    auth = useAuth();
    client = useQueryClient();
    return null;
  };
  render(
    <MemoryRouter>
      <AuthProvider>
        <SessionQueries>
          <Probe />
        </SessionQueries>
      </AuthProvider>
    </MemoryRouter>,
  );
  const signedIn = client;
  signedIn.setQueryData(["applications"], ["Sam's"]);

  // the same user, with a changed profile, keeps the cache
  act(() => auth.updateUser({ firstName: "Samantha" }));
  expect(client).toBe(signedIn);

  act(() => auth.logout());
  expect(client).not.toBe(signedIn);
  expect(signedIn.getQueryData(["applications"])).toBeUndefined();

  const signedOut = client;
  signedOut.setQueryData(["applications"], ["left over"]);
  await act(() => auth.login({ identifier: "kim", password: "password" }));
  expect(client).not.toBe(signedOut);
  expect(signedOut.getQueryData(["applications"])).toBeUndefined();

  const other = client;
  other.setQueryData(["applications"], ["Kim's"]);
  act(() => {
    window.dispatchEvent(new Event("auth:unauthorized"));
  });
  expect(client).not.toBe(other);
  expect(other.getQueryData(["applications"])).toBeUndefined();
});
