"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ProductSortSelect({ basePath, options, currentSort }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function handleValueChange(nextSort) {
    if (!nextSort || nextSort === currentSort) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", nextSort);
    params.delete("page");
    router.push(`${basePath}?${params.toString()}`);
  }

  return (
    <div className="inline-flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Sort by</span>
      <Select value={currentSort} onValueChange={handleValueChange}>
        <SelectTrigger
          aria-label="Sort products"
          className="min-w-44 border-border bg-background"
        >
          <SelectValue>
            {(value) =>
              options.find((opt) => opt.value === value)?.label ?? "Sort"
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent align="end">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
