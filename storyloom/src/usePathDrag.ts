import {
  useEffect,
  useRef,
  type PointerEvent,
  type KeyboardEvent,
} from "react";
import type { FlowNode } from "./flowGraph";
import type { Layout, PathMove, Point } from "./pathLayout";
import type { Story } from "./model";

interface Gesture {
  pointer: number;
  id: string;
  down: Point;
  start: Point;
  scale: number;
  active: boolean;
}

type Pointer = PointerEvent<HTMLDivElement>;
export function usePathDrag(
  layout: Layout,
  zoom: number,
  freeze: (scale: number) => void,
  select: (id: string) => void,
  change: (fn: (story: Story) => void) => void,
  preview: (pos?: PathMove) => void,
) {
  const gesture = useRef<Gesture | null>(null);
  const suppress = useRef(false);
  function cancel() {
    gesture.current = null;
    preview();
  }
  useEffect(() => {
    const blur = () => {
      if (gesture.current) cancel();
    };
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") blur();
    };
    window.addEventListener("blur", blur);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("blur", blur);
      window.removeEventListener("keydown", key);
    };
  }, []);
  function save(id: string, point: Point) {
    const pos = layout.saved(point);
    change((d) => {
      const scene = d.scenes.find((v) => v.id === id);
      if (scene) scene.pathPosition = pos;
    });
  }
  function down(e: Pointer, node: FlowNode, card: HTMLElement) {
    // Retain native click and double-click until crossing the drag threshold.
    card.setPointerCapture(e.pointerId);
    gesture.current = {
      pointer: e.pointerId,
      id: node.c.id,
      start: { x: layout.px(node), y: layout.py(node) },
      down: { x: e.clientX, y: e.clientY },
      scale: zoom,
      active: false,
    };
  }
  function point(e: Pointer, t: Gesture) {
    return {
      id: t.id,
      x: t.start.x + (e.clientX - t.down.x) / t.scale,
      y: t.start.y + (e.clientY - t.down.y) / t.scale,
    };
  }
  function move(e: Pointer) {
    const t = gesture.current;
    if (!t || e.pointerId !== t.pointer) return false;
    if (!t.active) {
      if (
        Math.hypot(e.clientX - t.down.x, e.clientY - t.down.y) <
        (e.pointerType === "touch" ? 7 : 4)
      )
        return true;
      t.active = true;
      suppress.current = true;
      e.currentTarget.setPointerCapture(t.pointer);
      freeze(t.scale);
      select(t.id);
    }
    preview(point(e, t));
    return true;
  }
  function end(e: Pointer, drop: boolean) {
    const t = gesture.current;
    if (!t || t.pointer !== e.pointerId) return;
    cancel();
    if (drop && t.active) {
      const pos = point(e, t);
      if (pos.x !== t.start.x || pos.y !== t.start.y) save(t.id, pos);
    }
  }
  function nudge(e: KeyboardEvent, node: FlowNode) {
    if (!e.altKey || !e.key.startsWith("Arrow") || gesture.current) return;
    e.preventDefault();
    const step = e.shiftKey ? 40 : 8;
    const dx =
      e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0;
    const dy = e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0;
    freeze(zoom);
    select(node.c.id);
    save(node.c.id, { x: layout.px(node) + dx, y: layout.py(node) + dy });
  }
  return { gesture, suppress, cancel, down, move, end, nudge };
}
