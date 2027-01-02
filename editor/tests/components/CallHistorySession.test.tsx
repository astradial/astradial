import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { contacts } from "@/lib/crm/client";
import { calls, setOrgToken } from "@/lib/pbx/client";

import CallsPage from "../../app/dashboard/[orgId]/calls/page";

vi.mock("next/navigation", () => ({ useParams: () => ({ orgId: "org-a" }) }));

function token(orgId: string) {
  return `e30.${btoa(JSON.stringify({ orgId }))}.sig`;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it("saves with the history tab's credential when another tab switches orgs", async () => {
  const request = vi.fn().mockResolvedValue(new Response("{}"));
  vi.stubGlobal("fetch", request);
  setOrgToken(token("org-a"));
  localStorage.setItem("pbx_org_token", token("org-b"));
  await contacts.create({ first_name: "Ada" }, "org-a");
  expect(request.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${token("org-a")}`);
});

it.each(["", token("org-b")])(
  "blocks stale lead submissions even with an API key",
  async (credential) => {
    const request = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", request);
    setOrgToken(credential);
    localStorage.setItem("pbx_api_key", "fallback");
    await expect(contacts.create({ first_name: "Ada" }, "org-a")).rejects.toThrow(/organization/);
    expect(request).not.toHaveBeenCalled();
  }
);

it("shows a recovery message until the matching organization token arrives", async () => {
  setOrgToken("");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("[]"))
  );
  const history = vi
    .spyOn(calls, "history")
    .mockResolvedValue({ items: [], page: 1, pages: 0, hasMore: false, total: 0 });
  render(<CallsPage />);
  expect(screen.getByRole("alert")).toHaveTextContent(/sign in/i);
  expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();
  act(() => setOrgToken(token("org-b")));
  expect(history).not.toHaveBeenCalled();
  act(() => setOrgToken(token("org-a")));
  expect(await screen.findByText("No call records")).toBeInTheDocument();
  expect(history).toHaveBeenCalledTimes(1);
});
