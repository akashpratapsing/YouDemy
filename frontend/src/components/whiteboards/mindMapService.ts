import { CaptureUpdateAction } from '@excalidraw/excalidraw';
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import {
  DEFAULT_STROKE_COLOR,
  appendBoundArrow,
  computeConnectorGeometry,
  createBoundArrowElement,
  getCanvasElements,
  getMindMapMeta,
  refreshBoundArrowGeometry,
  removeBoundArrow,
  type CanvasStyleState,
  type ConnectorShape,
  type MindMapEdgeMeta,
  type MindMapMeta,
  type MindMapNodeMeta,
  type WhiteboardSceneApi,
} from '@/components/whiteboards/canvasAdapter';

export {
  appendBoundArrow,
  computeConnectorGeometry,
  createBoundArrowElement,
  getMindMapMeta,
  type MindMapEdgeMeta,
  type MindMapMeta,
  type MindMapNodeMeta,
};

const LEVEL_FILLS = ['#bfdbfe', '#fef08a', '#bbf7d0', '#e9d5ff'] as const;
const H_GAP = 80;
const V_GAP = 24;
const MIND_MAP_CONNECTOR_SHAPE: ConnectorShape = 'curved';

const SELECTION_TOOL = {
  type: 'selection' as const,
  customType: null,
  locked: false,
  lastActiveTool: null,
};

function nextId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mm-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function randomSeed(): number {
  return Math.floor(Math.random() * 2_000_000_000);
}

function bumpElement(
  element: OrderedExcalidrawElement,
  updates: Record<string, unknown>,
): OrderedExcalidrawElement {
  return {
    ...element,
    ...updates,
    version: (element.version ?? 1) + 1,
    versionNonce: randomSeed(),
  } as OrderedExcalidrawElement;
}

export function isMindMapNode(element: OrderedExcalidrawElement): boolean {
  return !element.isDeleted && getMindMapMeta(element)?.role === 'node';
}

export function isMindMapEdge(element: OrderedExcalidrawElement): boolean {
  return !element.isDeleted && getMindMapMeta(element)?.role === 'edge';
}

/** Returns the single selected mind-map node, if any. */
export function getSelectedMindMapNodeId(api: WhiteboardSceneApi): string | null {
  const selected = api.getAppState().selectedElementIds ?? {};
  const nodes = getCanvasElements(api).filter((el) => isMindMapNode(el) && selected[el.id]);
  return nodes.length === 1 ? nodes[0].id : null;
}

function nodeSizeForLevel(level: number): { width: number; height: number; fontSize: number; label: string } {
  if (level === 0) return { width: 180, height: 64, fontSize: 20, label: 'Central Topic' };
  if (level === 1) return { width: 160, height: 52, fontSize: 16, label: 'Branch' };
  return { width: 148, height: 46, fontSize: 16, label: 'Subtopic' };
}

function fillForLevel(level: number): string {
  return LEVEL_FILLS[level % LEVEL_FILLS.length];
}

function createShapeAndLabel(opts: {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  fontSize: number;
  backgroundColor: string;
  strokeColor?: string;
  meta: MindMapNodeMeta;
}): { shape: OrderedExcalidrawElement; label: OrderedExcalidrawElement } {
  const labelId = nextId();
  const now = Date.now();
  const seed = randomSeed();
  const shape = {
    id: opts.id,
    type: 'rectangle',
    x: opts.x,
    y: opts.y,
    width: opts.width,
    height: opts.height,
    angle: 0,
    strokeColor: opts.strokeColor ?? DEFAULT_STROKE_COLOR,
    backgroundColor: opts.backgroundColor,
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index: null,
    roundness: { type: 3 },
    seed,
    version: 1,
    versionNonce: seed,
    isDeleted: false,
    boundElements: [{ id: labelId, type: 'text' }],
    updated: now,
    link: null,
    locked: false,
    customData: { mindMap: opts.meta },
  } as unknown as OrderedExcalidrawElement;

  const label = {
    id: labelId,
    type: 'text',
    x: opts.x + 12,
    y: opts.y + Math.max(8, (opts.height - opts.fontSize * 1.25) / 2),
    width: Math.max(40, opts.width - 24),
    height: opts.fontSize * 1.25,
    angle: 0,
    strokeColor: opts.strokeColor ?? DEFAULT_STROKE_COLOR,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index: null,
    roundness: null,
    seed: randomSeed(),
    version: 1,
    versionNonce: randomSeed(),
    isDeleted: false,
    boundElements: null,
    updated: now,
    link: null,
    locked: false,
    text: opts.text,
    fontSize: opts.fontSize,
    fontFamily: 1,
    textAlign: 'center',
    verticalAlign: 'middle',
    containerId: opts.id,
    originalText: opts.text,
    autoResize: true,
    lineHeight: 1.25,
  } as unknown as OrderedExcalidrawElement;

  return { shape, label };
}

function createMindMapEdge(
  source: OrderedExcalidrawElement,
  target: OrderedExcalidrawElement,
  meta: MindMapEdgeMeta,
  style?: Partial<CanvasStyleState>,
): OrderedExcalidrawElement {
  return createBoundArrowElement({
    source,
    target,
    shape: MIND_MAP_CONNECTOR_SHAPE,
    direction: 'end',
    strokeColor: style?.strokeColor,
    strokeWidth: style?.strokeWidth,
    customData: { mindMap: meta },
  });
}

function collectDescendantIds(
  elements: readonly OrderedExcalidrawElement[],
  rootNodeId: string,
): Set<string> {
  const subtreeIds = new Set<string>([rootNodeId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const el of elements) {
      const meta = getMindMapMeta(el);
      if (
        isMindMapNode(el) &&
        meta?.role === 'node' &&
        meta.parentId &&
        subtreeIds.has(meta.parentId) &&
        !subtreeIds.has(el.id)
      ) {
        subtreeIds.add(el.id);
        expanded = true;
      }
    }
  }
  return subtreeIds;
}

function labelPositionFor(container: OrderedExcalidrawElement, fontSize: number) {
  return {
    x: container.x + 12,
    y: container.y + Math.max(8, (container.height - fontSize * 1.25) / 2),
  };
}

/**
 * Deterministically lays out a mind-map root as a left-to-right hierarchy.
 * Connectors and bound text labels are repositioned to match the new nodes.
 */
export function applyMindMapLayout(
  elements: readonly OrderedExcalidrawElement[],
  rootId: string,
): OrderedExcalidrawElement[] {
  const nodes = elements.filter((el) => isMindMapNode(el) && getMindMapMeta(el)?.rootId === rootId);
  const root = nodes.find((el) => el.id === rootId) ?? nodes.find((el) => getMindMapMeta(el)?.role === 'node' && (getMindMapMeta(el) as MindMapNodeMeta).parentId === null);
  if (!root) return [...elements];

  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const childrenMap = new Map<string, OrderedExcalidrawElement[]>();
  for (const node of nodes) {
    const meta = getMindMapMeta(node) as MindMapNodeMeta;
    if (meta.parentId && nodeById.has(meta.parentId)) {
      const siblings = childrenMap.get(meta.parentId) ?? [];
      siblings.push(node);
      childrenMap.set(meta.parentId, siblings);
    }
  }
  // Deterministic ordering across calls and document reloads.
  for (const siblings of childrenMap.values()) {
    siblings.sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
  }

  const subtreeHeights = new Map<string, number>();
  const measure = (id: string, visited = new Set<string>()): number => {
    if (visited.has(id)) return 60;
    visited.add(id);
    const node = nodeById.get(id);
    if (!node) return 60;
    const children = childrenMap.get(id) ?? [];
    const childrenSum =
      children.reduce((sum, child) => sum + measure(child.id, visited), 0) +
      V_GAP * (children.length - 1);
    const total = Math.max(node.height, childrenSum);
    subtreeHeights.set(id, total);
    return total;
  };
  measure(root.id);

  const newPositions = new Map<string, { x: number; y: number }>();
  const assign = (id: string, x: number, topY: number, visited = new Set<string>()) => {
    if (visited.has(id)) return;
    visited.add(id);
    const node = nodeById.get(id);
    if (!node) return;
    const totalH = subtreeHeights.get(id) ?? node.height;
    newPositions.set(id, { x: Math.round(x), y: Math.round(topY + (totalH - node.height) / 2) });

    let cursorY = topY;
    for (const child of childrenMap.get(id) ?? []) {
      const childH = subtreeHeights.get(child.id) ?? child.height;
      assign(child.id, Math.round(x + node.width + H_GAP), cursorY, visited);
      cursorY += childH + V_GAP;
    }
  };
  const rootTotalH = subtreeHeights.get(root.id) ?? root.height;
  assign(root.id, root.x, Math.round(root.y - (rootTotalH - root.height) / 2));

  const movedNodes = new Map<string, OrderedExcalidrawElement>();
  for (const node of nodes) {
    const pos = newPositions.get(node.id);
    movedNodes.set(
      node.id,
      pos ? bumpElement(node, { x: pos.x, y: pos.y }) : node,
    );
  }

  const moved = elements.map((el) => {
    if (movedNodes.has(el.id)) return movedNodes.get(el.id)!;
    const containerId = (el as { containerId?: string | null }).containerId;
    if (el.type === 'text' && containerId && movedNodes.has(containerId)) {
      const container = movedNodes.get(containerId)!;
      const fontSize = (el as { fontSize?: number }).fontSize ?? 16;
      return bumpElement(el, labelPositionFor(container, fontSize));
    }
    return el;
  });

  return refreshBoundArrowGeometry(moved);
}

export function createMindMapRoot(
  api: WhiteboardSceneApi,
  options?: { text?: string; style?: Partial<CanvasStyleState> },
): string {
  const appState = api.getAppState();
  const zoom = appState.zoom?.value ?? 1;
  const width = appState.width ?? 1000;
  const height = appState.height ?? 700;
  const scrollX = appState.scrollX ?? 0;
  const scrollY = appState.scrollY ?? 0;

  const spec = nodeSizeForLevel(0);
  const centerX = -scrollX + width / (2 * zoom) - spec.width / 2;
  const centerY = -scrollY + height / (2 * zoom) - spec.height / 2;

  const rootId = nextId();
  const { shape, label } = createShapeAndLabel({
    id: rootId,
    x: Math.round(centerX),
    y: Math.round(centerY),
    width: spec.width,
    height: spec.height,
    text: options?.text ?? spec.label,
    fontSize: spec.fontSize,
    backgroundColor: options?.style?.backgroundColor ?? fillForLevel(0),
    strokeColor: options?.style?.strokeColor,
    meta: { role: 'node', rootId, parentId: null, level: 0 },
  });

  api.updateScene({
    elements: [...getCanvasElements(api), shape, label],
    appState: {
      selectedElementIds: { [rootId]: true },
      activeTool: SELECTION_TOOL,
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });

  return rootId;
}

export function addMindMapChild(
  api: WhiteboardSceneApi,
  parentNodeId: string,
  style?: Partial<CanvasStyleState>,
): string | null {
  const elements = getCanvasElements(api);
  const parent = elements.find((el) => !el.isDeleted && el.id === parentNodeId);
  const parentMeta = parent ? getMindMapMeta(parent) : null;
  if (!parent || !parentMeta || parentMeta.role !== 'node') return null;

  const childLevel = parentMeta.level + 1;
  const spec = nodeSizeForLevel(childLevel);
  const existingChildren = elements
    .filter((el) => {
      const meta = getMindMapMeta(el);
      return isMindMapNode(el) && meta?.role === 'node' && meta.parentId === parent.id;
    })
    .sort((a, b) => a.y - b.y || a.x - b.x);

  const childX = Math.round(parent.x + parent.width + H_GAP);
  const lastChild = existingChildren[existingChildren.length - 1];
  const childY = lastChild
    ? Math.round(lastChild.y + lastChild.height + V_GAP)
    : Math.round(parent.y + (parent.height - spec.height) / 2);

  const childId = nextId();
  const { shape: childShape, label: childLabel } = createShapeAndLabel({
    id: childId,
    x: childX,
    y: childY,
    width: spec.width,
    height: spec.height,
    text: spec.label,
    fontSize: spec.fontSize,
    backgroundColor: style?.backgroundColor ?? fillForLevel(childLevel),
    strokeColor: style?.strokeColor,
    meta: {
      role: 'node',
      rootId: parentMeta.rootId,
      parentId: parent.id,
      level: childLevel,
    },
  });

  const edge = createMindMapEdge(parent, childShape, {
    role: 'edge',
    rootId: parentMeta.rootId,
    parentId: parent.id,
    childId,
  }, style);

  api.updateScene({
    elements: [
      ...elements.map((el) => (el.id === parent.id ? appendBoundArrow(el, edge.id) : el)),
      appendBoundArrow(childShape, edge.id),
      childLabel,
      edge,
    ],
    appState: {
      selectedElementIds: { [childId]: true },
      activeTool: SELECTION_TOOL,
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });

  return childId;
}

export function addMindMapSibling(api: WhiteboardSceneApi, nodeId: string): string | null {
  const elements = getCanvasElements(api);
  const node = elements.find((el) => !el.isDeleted && el.id === nodeId);
  const meta = node ? getMindMapMeta(node) : null;
  if (!node || !meta || meta.role !== 'node' || !meta.parentId) return null;
  return addMindMapChild(api, meta.parentId);
}

/**
 * Inserts a new parent above the selected node, rewiring its old edge and
 * shifting the node's entire subtree one level deeper.
 */
export function addMindMapParent(api: WhiteboardSceneApi, nodeId: string): string | null {
  const elements = getCanvasElements(api);
  const node = elements.find((el) => !el.isDeleted && el.id === nodeId);
  const nodeMeta = node ? getMindMapMeta(node) : null;
  if (!node || !nodeMeta || nodeMeta.role !== 'node') return null;

  const oldParent = nodeMeta.parentId
    ? elements.find((el) => !el.isDeleted && el.id === nodeMeta.parentId)
    : undefined;
  const newParentLevel = nodeMeta.level;
  const spec = nodeSizeForLevel(newParentLevel);
  const newParentId = nextId();
  const newRootId = oldParent ? nodeMeta.rootId : newParentId;

  const { shape: rawNewParent, label: newParentLabel } = createShapeAndLabel({
    id: newParentId,
    x: Math.round(node.x - spec.width - H_GAP),
    y: Math.round(node.y + (node.height - spec.height) / 2),
    width: spec.width,
    height: spec.height,
    text: oldParent ? 'Group' : 'Central Topic',
    fontSize: spec.fontSize,
    backgroundColor: fillForLevel(newParentLevel),
    meta: {
      role: 'node',
      rootId: newRootId,
      parentId: oldParent ? oldParent.id : null,
      level: newParentLevel,
    },
  });

  const oldEdge = oldParent
    ? elements.find((el) => {
        const meta = getMindMapMeta(el);
        return isMindMapEdge(el) && meta?.role === 'edge' && meta.parentId === oldParent.id && meta.childId === node.id;
      })
    : undefined;

  const edgesToAdd: OrderedExcalidrawElement[] = [];
  let newParentShape = rawNewParent;
  let updatedNode = node;
  let updatedOldParent = oldParent;

  if (oldParent) {
    const upperEdge = createMindMapEdge(oldParent, newParentShape, {
      role: 'edge',
      rootId: newRootId,
      parentId: oldParent.id,
      childId: newParentId,
    });
    edgesToAdd.push(upperEdge);
    updatedOldParent = appendBoundArrow(
      oldEdge ? removeBoundArrow(oldParent, oldEdge.id) : oldParent,
      upperEdge.id,
    );
    newParentShape = appendBoundArrow(newParentShape, upperEdge.id);
  }

  const lowerEdge = createMindMapEdge(newParentShape, updatedNode, {
    role: 'edge',
    rootId: newRootId,
    parentId: newParentId,
    childId: updatedNode.id,
  });
  edgesToAdd.push(lowerEdge);
  newParentShape = appendBoundArrow(newParentShape, lowerEdge.id);
  updatedNode = appendBoundArrow(
    oldEdge ? removeBoundArrow(updatedNode, oldEdge.id) : updatedNode,
    lowerEdge.id,
  );

  const subtreeIds = collectDescendantIds(elements, node.id);
  const nextElements = elements
    .filter((el) => el.id !== oldEdge?.id)
    .map((el) => {
      if (updatedOldParent && el.id === updatedOldParent.id) return updatedOldParent;
      if (el.id === updatedNode.id) {
        return bumpElement(updatedNode, {
          customData: {
            mindMap: {
              role: 'node',
              rootId: newRootId,
              parentId: newParentId,
              level: nodeMeta.level + 1,
            } satisfies MindMapNodeMeta,
          },
        });
      }
      const meta = getMindMapMeta(el);
      if (meta?.role === 'node' && subtreeIds.has(el.id)) {
        return bumpElement(el, {
          customData: {
            mindMap: { ...meta, rootId: newRootId, level: meta.level + 1 } satisfies MindMapNodeMeta,
          },
        });
      }
      if (meta?.role === 'edge' && subtreeIds.has(meta.childId)) {
        return bumpElement(el, {
          customData: { mindMap: { ...meta, rootId: newRootId } satisfies MindMapEdgeMeta },
        });
      }
      return el;
    });

  const withNewParent = [...nextElements, newParentShape, newParentLabel, ...edgesToAdd];
  const laidOut = applyMindMapLayout(withNewParent, newRootId);

  api.updateScene({
    elements: laidOut,
    appState: { selectedElementIds: { [newParentId]: true }, activeTool: SELECTION_TOOL },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });

  return newParentId;
}

/**
 * Deletes selected mind-map nodes along with their bound labels and incident
 * connectors, reparenting surviving children to the nearest surviving ancestor
 * so the hierarchy never contains dangling references.
 * Returns false when the selection contains no mind-map nodes.
 */
export function deleteMindMapSelection(api: WhiteboardSceneApi): boolean {
  const appState = api.getAppState();
  const selectedIds = new Set(
    Object.keys(appState.selectedElementIds ?? {}).filter((id) => appState.selectedElementIds?.[id]),
  );
  const elements = getCanvasElements(api);
  const selectedNodes = elements.filter((el) => isMindMapNode(el) && selectedIds.has(el.id));
  if (selectedNodes.length === 0) return false;

  const toDelete = new Set<string>(selectedIds);
  for (const element of elements) {
    const containerId = (element as { containerId?: string | null }).containerId;
    if (element.type === 'text' && containerId && toDelete.has(containerId)) {
      toDelete.add(element.id);
    }
  }
  for (const element of elements) {
    const meta = getMindMapMeta(element);
    if (isMindMapEdge(element) && meta?.role === 'edge' &&
      (toDelete.has(meta.parentId) || toDelete.has(meta.childId))) {
      toDelete.add(element.id);
    }
    if (element.type === 'arrow' && !toDelete.has(element.id)) {
      const startId = (element as { startBinding?: { elementId: string } | null }).startBinding?.elementId;
      const endId = (element as { endBinding?: { elementId: string } | null }).endBinding?.elementId;
      if ((startId && toDelete.has(startId)) || (endId && toDelete.has(endId))) {
        toDelete.add(element.id);
      }
    }
  }

  const oldNodeById = new Map(
    elements.filter(isMindMapNode).map((node) => [node.id, node]),
  );
  const updatedMetaById = new Map<string, MindMapNodeMeta>();
  const reparentedIds = new Set<string>();

  const resolveAncestor = (nodeId: string, visited = new Set<string>()): OrderedExcalidrawElement | null => {
    if (visited.has(nodeId)) return null;
    visited.add(nodeId);
    const meta = oldNodeById.get(nodeId) ? getMindMapMeta(oldNodeById.get(nodeId)!) : null;
    if (!meta || meta.role !== 'node') return null;
    if (!meta.parentId) return null;
    const parent = oldNodeById.get(meta.parentId);
    if (!parent) return null;
    if (!toDelete.has(parent.id)) return parent;
    return resolveAncestor(parent.id, visited);
  };

  const nodeOrder = elements
    .filter(isMindMapNode)
    .sort((a, b) => (getMindMapMeta(a) as MindMapNodeMeta).level - (getMindMapMeta(b) as MindMapNodeMeta).level);

  for (const node of nodeOrder) {
    if (toDelete.has(node.id)) continue;
    const oldMeta = getMindMapMeta(node) as MindMapNodeMeta;
    if (!toDelete.has(oldMeta.parentId ?? '')) {
      const parentMeta = oldMeta.parentId ? updatedMetaById.get(oldMeta.parentId) : null;
      updatedMetaById.set(node.id, {
        role: 'node',
        rootId: parentMeta ? parentMeta.rootId : oldMeta.rootId,
        parentId: oldMeta.parentId,
        level: parentMeta ? parentMeta.level + 1 : oldMeta.level,
      });
      continue;
    }
    const ancestor = resolveAncestor(node.id);
    const ancestorMeta = ancestor ? updatedMetaById.get(ancestor.id) : null;
    reparentedIds.add(node.id);
    updatedMetaById.set(node.id, {
      role: 'node',
      rootId: ancestor ? (ancestorMeta?.rootId ?? ancestor.id) : node.id,
      parentId: ancestor?.id ?? null,
      level: ancestor ? (ancestorMeta?.level ?? 0) + 1 : 0,
    });
  }

  const newEdges: OrderedExcalidrawElement[] = [];
  const survivingNodes = new Map(
    elements.filter((el) => isMindMapNode(el) && !toDelete.has(el.id)).map((node) => [node.id, node]),
  );

  for (const nodeId of reparentedIds) {
    const meta = updatedMetaById.get(nodeId);
    if (!meta?.parentId || toDelete.has(meta.parentId)) continue;
    const parent = survivingNodes.get(meta.parentId);
    const child = survivingNodes.get(nodeId);
    if (!parent || !child) continue;
    const edge = createMindMapEdge(parent, child, {
      role: 'edge',
      rootId: meta.rootId,
      parentId: parent.id,
      childId: child.id,
    });
    newEdges.push(edge);
  }

  const surviving = elements
    .filter((el) => !toDelete.has(el.id))
    .map((el) => {
      let next = el;
      if (next.boundElements?.some((bound) => toDelete.has(bound.id))) {
        next = bumpElement(next, {
          boundElements: next.boundElements.filter((bound) => !toDelete.has(bound.id)),
        });
      }
      const meta = getMindMapMeta(next);
      const updatedMeta = meta?.role === 'node' ? updatedMetaById.get(next.id) : null;
      if (updatedMeta && JSON.stringify(next.customData?.mindMap) !== JSON.stringify(updatedMeta)) {
        next = bumpElement(next, { customData: { ...next.customData, mindMap: updatedMeta } });
      } else if (meta?.role === 'edge') {
        const edgeRootId =
          updatedMetaById.get(meta.childId)?.rootId ?? updatedMetaById.get(meta.parentId)?.rootId;
        if (edgeRootId && edgeRootId !== meta.rootId) {
          const edgeMeta: MindMapEdgeMeta = { ...meta, rootId: edgeRootId };
          next = bumpElement(next, { customData: { ...next.customData, mindMap: edgeMeta } });
        }
      }
      return next;
    })
    .map((el) => newEdges.reduce((current, edge) => {
      const startId = (edge as { startBinding?: { elementId: string } | null }).startBinding?.elementId;
      const endId = (edge as { endBinding?: { elementId: string } | null }).endBinding?.elementId;
      if (current.id === startId || current.id === endId) return appendBoundArrow(current, edge.id);
      return current;
    }, el));

  const affectedRoots = new Set(
    [...surviving]
      .filter(isMindMapNode)
      .map((node) => (getMindMapMeta(node) as MindMapNodeMeta).rootId),
  );
  let nextElements = [...surviving, ...newEdges];
  for (const rootId of affectedRoots) {
    nextElements = applyMindMapLayout(nextElements, rootId);
  }

  api.updateScene({
    elements: nextElements,
    appState: { selectedElementIds: {} },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  return true;
}

/**
 * Arranges all nodes belonging to the same mind-map root into a clean
 * left-to-right hierarchical tree and updates bound connectors & labels.
 */
export function layoutMindMap(api: WhiteboardSceneApi, nodeId: string): boolean {
  const elements = getCanvasElements(api);
  const target = elements.find((el) => !el.isDeleted && el.id === nodeId);
  const targetMeta = target ? getMindMapMeta(target) : null;
  if (!target || !targetMeta || targetMeta.role !== 'node') return false;

  api.updateScene({
    elements: applyMindMapLayout(elements, targetMeta.rootId),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  return true;
}
