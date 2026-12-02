"use client";

import { Reorder, useDragControls } from "framer-motion";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Liste réordonnable : glisser-déposer (poignée) ou flèches haut/bas (tactile, clavier).
 * onCommit est appelé avec le nouvel ordre des identifiants.
 */
export function SortableList<T extends { id: string }>({
  items,
  onCommit,
  render,
  disabled,
}: {
  items: T[];
  onCommit: (ids: string[]) => void;
  render: (item: T) => ReactNode;
  disabled?: boolean;
}) {
  const [order, setOrder] = useState(items);
  const orderRef = useRef(items);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrder(items);
    orderRef.current = items;
  }, [items]);

  function update(next: T[]) {
    setOrder(next);
    orderRef.current = next;
  }
  function commit() {
    const ids = orderRef.current.map((i) => i.id);
    if (ids.join() !== items.map((i) => i.id).join()) onCommit(ids);
  }
  function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[index], next[j]] = [next[j], next[index]];
    update(next);
    onCommit(next.map((i) => i.id));
  }

  return (
    <Reorder.Group axis="y" values={order} onReorder={update} className="space-y-2">
      {order.map((item, i) => (
        <Row key={item.id} item={item} onDrop={commit} disabled={disabled}>
          <div className="flex flex-col">
            <button type="button" disabled={disabled || i === 0} onClick={() => move(i, -1)} className="rounded-md p-0.5 text-subtle hover:text-fg disabled:opacity-25" aria-label="Monter">
              <ArrowUp className="size-3.5" />
            </button>
            <button type="button" disabled={disabled || i === order.length - 1} onClick={() => move(i, 1)} className="rounded-md p-0.5 text-subtle hover:text-fg disabled:opacity-25" aria-label="Descendre">
              <ArrowDown className="size-3.5" />
            </button>
          </div>
          <div className="min-w-0 flex-1">{render(item)}</div>
        </Row>
      ))}
    </Reorder.Group>
  );
}

function Row<T extends { id: string }>({ item, children, onDrop, disabled }: { item: T; children: ReactNode; onDrop: () => void; disabled?: boolean }) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      className="flex items-center gap-2 rounded-2xl bg-surface-strong/80 px-2 py-2 ring-1 ring-line"
      whileDrag={{ scale: 1.02, boxShadow: "var(--shadow-deep)" }}
    >
      <button
        type="button"
        disabled={disabled}
        onPointerDown={(e) => !disabled && controls.start(e)}
        className={cn("cursor-grab touch-none rounded-lg p-1.5 text-subtle hover:bg-fg/5 hover:text-fg active:cursor-grabbing", disabled && "cursor-default opacity-30")}
        aria-label="Glisser pour réordonner"
      >
        <GripVertical className="size-5" />
      </button>
      {children}
    </Reorder.Item>
  );
}
