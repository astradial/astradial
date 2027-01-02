import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MarkLeadFromCall } from "@/components/calls/MarkLeadFromCall";
import { showToast } from "@/components/ui/Toast";
import { buildResolver } from "@/lib/calls/contactResolver";

const create = vi.hoisted(() => vi.fn());
vi.mock("@/lib/crm/client", () => ({ contacts: { create } }));
vi.mock("@/components/ui/Toast", () => ({ showToast: vi.fn() }));

const resolver = buildResolver({
  users: [{
    id: "1", username: "agent", full_name: null, extension: "1009", phone_number: "9876543210",
    failover_phone_number: "9876543211", ring_target: "ext", routing_type: "sip", status: "active",
  }],
  queues: [{ id: "2", name: "Sales", number: "5002", strategy: "ringall", status: "active" }],
  dids: [
    { id: "3", number: "8065978012", description: "Main", routing_type: "queue" },
    { id: "4", number: "5550100", description: "Short", routing_type: "queue" },
  ],
});
const inbound = { direction: "inbound", from_number: "+916382136190", to_number: "Queue 5002 [1009]" };
const outbound = { direction: "outbound", from_number: "1009", to_number: "+1 (415) 555-0101" };

function openDialog(log = inbound) {
  render(<MarkLeadFromCall orgId="org-a" log={log} resolver={resolver} />);
  fireEvent.click(screen.getByRole("button", { name: "Mark as lead" }));
  return screen.getByLabelText("First name");
}

function submitButton() {
  return screen.getByRole("button", { name: "Create lead" });
}

afterEach(() => {
  localStorage.removeItem("user_role");
  vi.resetAllMocks();
});

describe("MarkLeadFromCall", () => {
  it.each([
    { log: inbound, phone: inbound.from_number, role: "manager" },
    { log: outbound, phone: outbound.to_number, role: null },
  ])("saves the $log.direction external number once", async ({ log, phone, role }) => {
    if (role) localStorage.setItem("user_role", role);
    let finish!: () => void;
    create.mockReturnValueOnce(new Promise<void>((resolve) => { finish = resolve; }));
    const input = openDialog(log);
    expect(screen.getByText(phone)).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "  Ada  " } });
    const submit = submitButton();
    fireEvent.click(submit);
    expect(submit).toBeDisabled();
    fireEvent.click(submit);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({ first_name: "Ada", phone, lead_source: "phone", lead_status: "new" }, "org-a");
    expect(showToast).not.toHaveBeenCalled();
    finish();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(showToast).toHaveBeenCalledWith("Lead created", "success");
  });

  it.each([
    { ...inbound, direction: "internal" },
    { ...inbound, direction: "unknown" },
    { ...outbound, to_number: "Queue 5002 [1009]" },
    { ...outbound, to_number: "5002" },
    { ...outbound, to_number: "1009" },
    { ...outbound, to_number: "12345" },
    { ...outbound, to_number: "+918065978012" },
    { ...inbound, from_number: "+919876543210" },
    { ...inbound, from_number: "9876543211" },
    { ...inbound, from_number: "anonymous" },
    { ...inbound, from_number: "" },
    { ...inbound, from_number: "5550100" },
    { ...outbound, to_number: "5550100" },
  ])("hides the action for $direction $from_number to $to_number", (log) => {
    render(<MarkLeadFromCall orgId="org-a" log={log} resolver={resolver} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("keeps the action for a nonregistered seven-digit external number", () => {
    const phone = "5550199";
    const input = openDialog({ ...inbound, from_number: phone });
    expect(screen.getByText(phone)).toBeInTheDocument();
    expect(input).toBeInTheDocument();
  });

  it("hides the action for agents", () => {
    localStorage.setItem("user_role", "agent");
    render(<MarkLeadFromCall orgId="org-a" log={inbound} resolver={resolver} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("requires a nonblank name and cancels without writing", () => {
    localStorage.setItem("user_role", "owner");
    const input = openDialog();
    expect(submitButton()).toBeDisabled();
    fireEvent.change(input, { target: { value: "   " } });
    expect(submitButton()).toBeDisabled();
    fireEvent.change(input, { target: { value: "Ada" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it("keeps the name after rejection and allows retry", async () => {
    localStorage.setItem("user_role", "admin");
    create.mockRejectedValueOnce(new Error("Save failed")).mockResolvedValueOnce({});
    const input = openDialog();
    fireEvent.change(input, { target: { value: "Ada" } });
    fireEvent.click(submitButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
    expect(input).toHaveValue("Ada");
    expect(showToast).not.toHaveBeenCalled();
    fireEvent.click(submitButton());
    await waitFor(() => expect(showToast).toHaveBeenCalledWith("Lead created", "success"));
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[1]).toEqual(create.mock.calls[0]);
  });
});
