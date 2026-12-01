"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PrintButton() {
  return (
    <Button variant="outline" onClick={() => window.print()}>
      Print card
    </Button>
  );
}

export function PhotoUpload({ memberId }: { memberId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/members/${memberId}/photo`, {
      method: "POST",
      body: new FormData(form),
    });
    setBusy(false);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      return setError(
        json.fieldErrors?.photo?.[0] ?? json.error ?? "Upload failed",
      );
    }
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={upload} className="flex flex-wrap items-end gap-2">
      <div className="grid gap-2">
        <Label htmlFor="photo">Photo (JPEG, PNG or WebP, max 2 MB)</Label>
        <Input
          id="photo"
          name="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
          aria-describedby="photo-error"
        />
      </div>
      <Button type="submit" disabled={busy}>
        {busy ? "Uploading…" : "Upload photo"}
      </Button>
      <p
        id="photo-error"
        role={error ? "alert" : undefined}
        className="basis-full text-sm text-destructive"
      >
        {error}
      </p>
    </form>
  );
}
