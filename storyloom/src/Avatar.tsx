import type { Item } from "./model";
export function Avatar({ p }: { p: Item }) {
  return (
    <span
      className="avatar"
      title={p.name}
      style={
        p.pic < 0
          ? {}
          : {
              backgroundImage: "url(./art/cast.webp)",
              backgroundSize: "400% 400%",
              backgroundPosition:
                ((p.pic % 4) * 100) / 3 +
                "% " +
                (p.pic < 4 ? 0 : 100 / 3) +
                "%",
            }
      }
    >
      {p.pic < 0 ? p.name.slice(0, 1) : ""}
    </span>
  );
}
