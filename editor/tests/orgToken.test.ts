import { afterEach, describe, expect, it, vi } from "vitest";

import { getJwtExpiryMs, getJwtOrgId } from "@/lib/auth/authStore";
import { getOrgTokenOrgId, setOrgToken, subscribeOrgToken } from "@/lib/pbx/client";

function jwt(payload: Record<string, unknown>): string {
  const body = btoa(JSON.stringify(payload)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `e30.${body}.sig`;
}

afterEach(() => {
  localStorage.clear();
});

describe("JWT claims", () => {
  it("reads the orgId claim", () => {
    expect(getJwtOrgId(jwt({ orgId: "org-b", exp: 10 }))).toBe("org-b");
  });

  it("returns null without a usable orgId", () => {
    expect(getJwtOrgId(jwt({ isAdmin: true }))).toBeNull();
    expect(getJwtOrgId(jwt({ orgId: "" }))).toBeNull();
    expect(getJwtOrgId("not-a-jwt")).toBeNull();
    expect(getJwtOrgId("")).toBeNull();
  });

  it("still reads exp as milliseconds", () => {
    expect(getJwtExpiryMs(jwt({ exp: 10 }))).toBe(10_000);
    expect(getJwtExpiryMs(jwt({ orgId: "org-b" }))).toBeNull();
  });
});

describe("org token identity", () => {
  it("notifies subscribers and reports the new token's organization", () => {
    const onChange = vi.fn();
    const unsubscribe = subscribeOrgToken(onChange);

    setOrgToken(jwt({ orgId: "org-a" }));
    expect(getOrgTokenOrgId()).toBe("org-a");
    setOrgToken(jwt({ orgId: "org-b" }));
    expect(getOrgTokenOrgId()).toBe("org-b");
    expect(onChange).toHaveBeenCalledTimes(2);

    unsubscribe();
    setOrgToken(jwt({ orgId: "org-c" }));
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
