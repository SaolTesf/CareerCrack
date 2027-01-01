// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { createQueryClient } from "../../api/queryClient";
import { ProfileSection } from "./ProfileSection";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const sam = {
  id: 1,
  firstName: "Sam",
  lastName: "Doe",
  username: "sam",
  email: "sam@example.com",
};

it.each([
  [400, { message: "No", fieldErrors: { currentPassword: "Wrong" } }],
  [200, { ...sam, email: "new@example.com" }],
])("keeps no password once a save is answered (%i)", async (status, body) => {
  vi.stubGlobal("fetch", async (url, config) =>
    config?.method === "PUT"
      ? new Response(JSON.stringify(body), { status })
      : new Response(JSON.stringify(sam), { status: 200 }),
  );
  const client = createQueryClient();
  const onNotify = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <ProfileSection user={sam} updateUser={vi.fn()} onNotify={onNotify} />
    </QueryClientProvider>,
  );
  const kept = () =>
    JSON.stringify(
      client
        .getMutationCache()
        .getAll()
        .map((mutation) => mutation.state.variables),
    );
  const type = (label, text) =>
    userEvent.type(screen.getByLabelText(label, { selector: "input" }), text);

  const email = await screen.findByLabelText("Email");
  await userEvent.clear(email);
  await userEvent.type(email, "new@example.com");
  await type(/^Your password/, "hunter2-secret");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => {
    if (status === 200) expect(onNotify).toHaveBeenCalled();
    else expect(screen.getByText("Wrong")).toBeInTheDocument();
  });

  await waitFor(() => expect(kept()).not.toContain("hunter2-secret"));
});
