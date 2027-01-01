// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { createQueryClient } from "../../api/queryClient";
import { PasswordSection } from "./PasswordSection";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const fill = async () => {
  const type = (label, text) =>
    userEvent.type(screen.getByLabelText(label, { selector: "input" }), text);
  await type(/^Current password/, "old-password");
  await type(/^New password/, "brand-new-password");
  await type(/^Confirm new password/, "brand-new-password");
  await userEvent.click(
    screen.getByRole("button", { name: "Change password" }),
  );
};

it.each([
  [400, { message: "No", fieldErrors: { currentPassword: "Wrong" } }],
  [200, { token: "new-token" }],
])("keeps no password once a change is answered (%i)", async (status, body) => {
  vi.stubGlobal(
    "fetch",
    async () => new Response(JSON.stringify(body), { status }),
  );
  const client = createQueryClient();
  const onNotify = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <PasswordSection onNotify={onNotify} />
    </QueryClientProvider>,
  );
  const kept = () =>
    JSON.stringify(
      client
        .getMutationCache()
        .getAll()
        .map((mutation) => mutation.state.variables),
    );

  await fill();
  await waitFor(() => {
    if (status === 200) expect(onNotify).toHaveBeenCalled();
    else expect(screen.getByText("Wrong")).toBeInTheDocument();
  });

  await waitFor(() => expect(kept()).not.toContain("password"));
});
