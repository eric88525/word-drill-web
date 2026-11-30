import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** A labelled shadcn Select over a fixed value→label map. */
export function Picker({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: Record<string, string>;
  onChange: (v: string) => void;
}) {
  const items = Object.entries(options).map(([value, label]) => ({ value, label }));
  return (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <Select items={items} value={value} onValueChange={(v) => v && onChange(v as string)}>
        <SelectTrigger className="min-w-28 bg-background/90 text-foreground"><SelectValue /></SelectTrigger>
        <SelectContent>
          {items.map((it) => <SelectItem key={it.value} value={it.value}>{it.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </label>
  );
}
