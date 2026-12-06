import { useCallback } from "react";
import {
    closestCenter, DndContext, DragOverlay, KeyboardSensor, PointerSensor, pointerWithin,
    useDndContext, useDraggable, useDroppable, useSensor, useSensors,
} from "@dnd-kit/core";
import { FaGripVertical } from "react-icons/fa";
import { isLayout } from "../data/layouts";

function keyboardCoordinates(event, { context, currentCoordinates }) {
    const direction = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.code];
    if (!direction || !context.collisionRect) return;
    event.preventDefault();

    const targets = context.droppableContainers.getEnabled()
        .filter(target => {
            const rect = context.droppableRects.get(target.id);
            return target.node.current && rect?.width && rect.height;
        })
        .sort((a, b) => a.node.current.compareDocumentPosition(b.node.current) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    const current = targets.findIndex(target => target.id === context.over?.id);
    const next = current < 0 ? (direction > 0 ? 0 : targets.length - 1) : current + direction;
    const rect = context.droppableRects.get(targets[next]?.id);
    if (!rect) return;
    const active = context.collisionRect;
    return {
        x: currentCoordinates.x + rect.left + rect.width / 2 - active.left - active.width / 2,
        y: currentCoordinates.y + rect.top + rect.height / 2 - active.top - active.height / 2,
    };
}

function detectCollision(args) {
    return args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);
}

const accessibility = {
    screenReaderInstructions: {
        draggable: "Press Space to pick up an element. Use the arrow keys to visit drop zones. Press Space or Enter to drop, or Escape to cancel.",
    },
    announcements: {
        onDragStart: ({ active }) => `Picked up ${active.data.current.label}.`,
        onDragOver: ({ over }) => over ? over.data.current.label : "No drop zone selected.",
        onDragEnd: ({ active, over }) => over
            ? `Dropped ${active.data.current.label}. ${over.data.current.label}.`
            : "No change.",
        onDragCancel: () => "Drag cancelled.",
    },
};

function OverlayLabel() {
    const { active } = useDndContext();
    return (
        <DragOverlay dropAnimation={null}>
            {active && <div className="rounded-md bg-text px-3 py-2 text-sm text-cream shadow-lg">{active.data.current.label}</div>}
        </DragOverlay>
    );
}

export function EditorDragDrop({ children, onDrop }) {
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
        useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates }),
    );

    return (
        <DndContext sensors={sensors} collisionDetection={detectCollision} accessibility={accessibility}
            onDragEnd={({ active, over }) => {
                if (over) onDrop(active.data.current, over.data.current.destination);
            }}
        >
            {children}
            <OverlayLabel />
        </DndContext>
    );
}

export function DragHandle({ source, className = "" }) {
    const id = source.kind ? JSON.stringify([source.kind, source.id])
        : source.template ? `library:${source.template.type}` : `block:${source.blockId}`;
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id, data: source });
    const setHandleRef = useCallback(node => {
        setNodeRef(node);
        setActivatorNodeRef(node);
    }, [setNodeRef, setActivatorNodeRef]);
    return (
        <button
            ref={setHandleRef}
            type="button"
            title={`Drag ${source.label}`}
            aria-label={`Drag ${source.label}`}
            className={`z-20 grid size-8 shrink-0 touch-none cursor-grab place-items-center rounded border border-text/20 bg-cream text-secondary hover:bg-primary active:cursor-grabbing ${isDragging ? "opacity-50" : ""} ${className}`}
            onClick={event => event.stopPropagation()}
            {...attributes}
            {...listeners}
        >
            <FaGripVertical aria-hidden="true" />
        </button>
    );
}

export function DropZone({ destination, label, canDrop }) {
    const { active } = useDndContext();
    const allowed = Boolean(active && canDrop(active.data.current, destination));
    const id = destination.kind
        ? JSON.stringify([destination.kind, destination.categoryId, destination.beforeId])
        : JSON.stringify([destination.parentId, destination.beforeId]);
    const { isOver, setNodeRef } = useDroppable({ id, disabled: !allowed, data: { destination, label } });

    return (
        <div
            ref={setNodeRef}
            className={allowed
                ? `my-1 min-h-7 rounded border border-dashed px-2 py-1 text-center text-xs ${isOver ? "border-text bg-primary font-semibold" : "border-secondary/50 bg-cream/85 text-secondary"}`
                : "hidden"}
            aria-hidden="true"
        >
            {label}
        </div>
    );
}

export function CanvasBlock({ block, parentId, children, canDrop }) {
    const label = (block.content || block.type).slice(0, 40);
    const layout = isLayout(block);
    const source = { blockId: block.id, label };
    return (
        <div className={`relative min-w-0 ${block.type === "column" ? "layout-column" : ""}`}>
            <DropZone destination={{ parentId, beforeId: block.id }} label={`Before ${label}`} canDrop={canDrop} />
            <div className="relative">
                {layout && <div className="mb-1 flex justify-end"><DragHandle source={source} /></div>}
                {children}
                {!layout && <DragHandle source={source} className="absolute top-0 right-0" />}
            </div>
            {layout && <DropZone
                destination={{ parentId: block.id, beforeId: null }}
                label={`Inside ${label}`}
                canDrop={canDrop}
            />}
        </div>
    );
}
