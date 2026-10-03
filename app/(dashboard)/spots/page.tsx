"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight, MapPin, Plus, Search } from "lucide-react"

import { DashboardShell } from "@/components/dashboard-shell"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { get, type Spot } from "@/lib/api"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 8

type StatusFilter = "all" | "live" | "inactive"

const filters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "inactive", label: "Inactive" },
]

function matchesQuery(spot: Spot, q: string) {
  if (!q) return true
  return [spot.name, spot.id, spot.incharge_name, spot.incharge_phone]
    .filter(Boolean)
    .some((v) => v.toLowerCase().includes(q))
}

function matchesStatus(spot: Spot, status: StatusFilter) {
  if (status === "live") return spot.is_active
  if (status === "inactive") return !spot.is_active
  return true
}

function buildPageNumbers(
  current: number,
  total: number
): (number | "ellipsis")[] {
  const candidates = [1, total, current - 1, current, current + 1]
  const pages = Array.from(new Set(candidates))
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b)

  const result: (number | "ellipsis")[] = []
  let prev = 0
  for (const p of pages) {
    if (p - prev > 1) result.push("ellipsis")
    result.push(p)
    prev = p
  }
  return result
}

function usageFromId(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0
  }
  return 8 + (Math.abs(h) % 91)
}

export default function SpotsPage() {
  const [spots, setSpots] = React.useState<Spot[] | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState("")
  const [status, setStatus] = React.useState<StatusFilter>("all")
  const [page, setPage] = React.useState(1)

  React.useEffect(() => {
    get<{ spots: Spot[] }>("/spots")
      .then((res) => setSpots(res.spots))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
  }, [])

  const filtered = React.useMemo(() => {
    if (!spots) return []
    const q = query.trim().toLowerCase()
    return spots.filter((s) => matchesQuery(s, q) && matchesStatus(s, status))
  }, [spots, query, status])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const start = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const end = Math.min(safePage * PAGE_SIZE, filtered.length)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  function resetPage() {
    setPage(1)
  }

  return (
    <DashboardShell
      title="Spots"
      subtitle="All spaces in the network"
      action={
        <Link href="/spots/new" className={buttonVariants()}>
          <Plus /> New spot
        </Link>
      }
    >
      {/* Toolbar: search + status filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search spots…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              resetPage()
            }}
            className="pl-9"
          />
        </div>

        <div className="flex w-fit items-center gap-1 rounded-lg border border-border bg-card p-1">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => {
                setStatus(f.value)
                resetPage()
              }}
              className={cn(
                "h-8 rounded-md px-3 text-sm font-medium transition-colors",
                status === f.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="mt-5 rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive">
          Couldn&apos;t load spots. {error}
        </div>
      ) : spots === null ? (
        <div className="mt-5 space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-5 flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-12 text-center">
          <MapPin className="size-8 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">
              {spots.length === 0 ? "No spots yet" : "No matches found"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {spots.length === 0
                ? "Create your first spot to get started."
                : "Try adjusting your search or filters."}
            </p>
          </div>
        </div>
      ) : (
        <section className="mt-5 overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
            <div>
              <p className="font-black">Spot directory</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {filtered.length} location{filtered.length === 1 ? "" : "s"}{" "}
                matching your search
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left">
              <thead className="bg-secondary/60 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Spot</th>
                  <th className="px-4 py-2.5">Location</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Usage</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pageItems.map((spot) => (
                  <tr key={spot.id} className="text-xs">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="grid size-8 place-items-center rounded-md bg-accent text-xs font-black text-primary">
                          {spot.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold">{spot.name}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {spot.idcard_type || "Hub"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {spot.latitude.toFixed(4)}, {spot.longitude.toFixed(4)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-sm px-2 py-1 text-[10px] font-bold",
                          spot.is_active
                            ? "bg-primary/10 text-primary"
                            : "bg-secondary text-muted-foreground"
                        )}
                      >
                        {spot.is_active ? "Live" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1 w-20 rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${usageFromId(spot.id)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold">
                          {usageFromId(spot.id)}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button className="font-bold text-primary hover:underline">
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-border p-4 sm:flex-row">
            <p className="text-xs text-muted-foreground">
              Showing {start}–{end} of {filtered.length} location
              {filtered.length === 1 ? "" : "s"}
            </p>

            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}
                aria-label="Previous page"
              >
                <ChevronLeft />
              </Button>

              <span className="px-2 text-sm font-medium text-foreground sm:hidden">
                Page {safePage} of {totalPages}
              </span>

              <div className="hidden items-center gap-1 sm:flex">
                {buildPageNumbers(safePage, totalPages).map((p, i) =>
                  p === "ellipsis" ? (
                    <span
                      key={`e-${i}`}
                      className="flex h-8 items-center px-1 text-sm text-muted-foreground"
                    >
                      …
                    </span>
                  ) : (
                    <Button
                      key={p}
                      type="button"
                      size="icon-sm"
                      variant={p === safePage ? "default" : "ghost"}
                      onClick={() => setPage(p)}
                      aria-label={`Go to page ${p}`}
                      aria-current={p === safePage ? "page" : undefined}
                    >
                      {p}
                    </Button>
                  )
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage(safePage + 1)}
                aria-label="Next page"
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
        </section>
      )}
    </DashboardShell>
  )
}