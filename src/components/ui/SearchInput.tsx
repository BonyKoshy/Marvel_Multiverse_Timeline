import { forwardRef, type InputHTMLAttributes } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Input } from "./Input";

export interface SearchInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> {
  value: string;
  onValueChange: (value: string) => void;
  label?: string;
  shortcutHint?: string;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  (
    {
      value,
      onValueChange,
      placeholder = "Search titles, years, universes...",
      shortcutHint,
      className,
      ...props
    },
    ref,
  ) => {
    const hasValue = value.length > 0;

    return (
      <Input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        placeholder={placeholder}
        className={cn("[&::-webkit-search-cancel-button]:hidden", className)}
        leadingIcon={<Search className="h-4 w-4" strokeWidth={1.75} />}
        trailingAction={
          hasValue ? (
            <button
              type="button"
              onClick={() => onValueChange("")}
              aria-label="Clear search"
              className="inline-flex h-9 w-9 md:h-7 md:w-7 items-center justify-center rounded-sm text-content-muted hover:bg-surface-subtle hover:text-content-primary transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : shortcutHint ? (
            <kbd
              aria-hidden="true"
              className="hidden sm:inline-flex items-center rounded-sm border border-border-subtle bg-surface-subtle px-1.5 py-0.5 font-mono text-[10px] font-medium text-content-muted mr-1"
            >
              {shortcutHint}
            </kbd>
          ) : null
        }
        {...props}
      />
    );
  },
);

SearchInput.displayName = "SearchInput";
