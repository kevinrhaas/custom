import type { Scene, Story } from "./model";
export function DecisionMaker({
  s,
  c,
  value,
  set,
  index,
}: {
  s: Story;
  c?: Scene;
  value?: string;
  set: (id?: string) => void;
  index?: number;
}) {
  const people = s.items.filter((p) => p.kind === "Characters");
  const group = (present: boolean) =>
    people.filter((p) => !!c?.refs.includes(p.id) === present);
  const here = group(true),
    others = group(false);
  return (
    <label>
      Who decides?
      <select
        aria-label={index ? "Who decides " + index : "Who decides"}
        value={value || ""}
        onChange={(e) => set(e.target.value || undefined)}
      >
        <option value="">Unassigned</option>
        {!!here.length && (
          <optgroup label="In this scene">
            {here.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </optgroup>
        )}
        {!!others.length && (
          <optgroup label="Add to this scene">
            {others.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  );
}
