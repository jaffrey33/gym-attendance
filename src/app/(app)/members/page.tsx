import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireUser } from "@/lib/dal";
import { searchMembers } from "@/lib/member-search";
import { fullName } from "@/lib/members";
import { MEMBER_STATUSES } from "@/lib/schemas";
import { StatusBadge } from "./status-badge";

export default async function MembersPage({
  searchParams,
}: PageProps<"/members">) {
  const user = await requireUser();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 100) : "";
  const status = MEMBER_STATUSES.find((s) => s === params.status);
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  const { members, total, pages } = await searchMembers({ q, status, page });

  const pageHref = (p: number) =>
    `/members?${new URLSearchParams({ ...(q && { q }), ...(status && { status }), page: String(p) })}`;

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-4xl font-semibold">Members</h1>
        {user.role !== "TRAINER" && (
          <Link href="/members/new" className={buttonVariants()}>
            Add member
          </Link>
        )}
      </div>

      <form role="search" className="flex flex-wrap gap-2" action="/members">
        <Input
          name="q"
          defaultValue={q}
          placeholder="Name, email, phone or code"
          aria-label="Search members"
          className="max-w-xs"
        />
        <Select
          name="status"
          defaultValue={status ?? "ALL"}
          items={[
            { value: "ALL", label: "All statuses" },
            ...MEMBER_STATUSES.map((s) => ({ value: s, label: s })),
          ]}
        >
          <SelectTrigger aria-label="Status" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {MEMBER_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Code</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((m) => (
            <TableRow key={m.id}>
              <TableCell>
                <Link
                  href={`/members/${m.id}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {fullName(m)}
                </Link>
              </TableCell>
              <TableCell className="member-code">{m.memberCode}</TableCell>
              <TableCell>{m.email}</TableCell>
              <TableCell>{m.phone}</TableCell>
              <TableCell>
                <StatusBadge status={m.status} />
              </TableCell>
            </TableRow>
          ))}
          {members.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="text-muted-foreground">
                No members found.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <nav aria-label="Pagination" className="flex items-center gap-3 text-sm">
        <span className="text-muted-foreground">
          {total} member{total === 1 ? "" : "s"} · page {Math.min(page, pages)}{" "}
          of {pages}
        </span>
        {page > 1 && <Link href={pageHref(page - 1)}>Previous</Link>}
        {page < pages && <Link href={pageHref(page + 1)}>Next</Link>}
      </nav>
    </div>
  );
}
