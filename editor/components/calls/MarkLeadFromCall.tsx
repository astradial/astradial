"use client";

import { useId, useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { showToast } from "@/components/ui/Toast";
import type { ContactResolver } from "@/lib/calls/contactResolver";
import { contacts } from "@/lib/crm/client";
import type { CallHistoryItem } from "@/lib/pbx/client";

interface Props {
  orgId: string;
  log: Pick<CallHistoryItem, "direction" | "from_number" | "to_number">;
  resolver: ContactResolver;
}

export function MarkLeadFromCall({ orgId, log, resolver }: Props) {
  const role = typeof window !== "undefined" ? localStorage.getItem("user_role") : null;
  if (role && !["owner", "admin", "manager"].includes(role)) return null;

  const number = log.direction === "inbound" ? log.from_number
    : log.direction === "outbound" ? log.to_number : null;
  const { kind, raw } = resolver.resolve(number);
  // Unmatched labels and short extensions also resolve as external.
  if (kind !== "external" || !/^\+?\d{7,15}$/.test(raw.replace(/[ ().-]/g, ""))) return null;

  return <LeadDialog key={`${orgId}:${raw}`} orgId={orgId} phone={raw} />;
}

function LeadDialog({ orgId, phone }: { orgId: string; phone: string }) {
  const nameId = useId();
  const [open, setOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function changeOpen(next: boolean) {
    if (saving) return;
    setOpen(next);
    setFirstName("");
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !firstName.trim()) return;
    setSaving(true);
    setError("");
    try {
      await contacts.create({
        first_name: firstName.trim(),
        phone,
        lead_source: "phone",
        lead_status: "new",
      }, orgId);
      setOpen(false);
      showToast("Lead created", "success");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Could not create lead. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><UserPlus className="h-4 w-4" />Mark as lead</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark as lead</DialogTitle>
          <DialogDescription>{phone}</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={nameId}>First name</Label>
            <Input id={nameId} required disabled={saving} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={() => changeOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || !firstName.trim()}>{saving ? "Saving…" : "Create lead"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
