'use client';

import { useCallback, useEffect, useMemo, type MouseEvent as ReactMouseEvent } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  type Node,
  type Edge,
  type NodeTypes,
  MarkerType,
  ConnectionLineType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AdminSkillNode, type AdminNodeData } from './AdminSkillNode';
import {
  buildNodePositions,
  type AdminGraphEdge,
  type AdminGraphNode,
  type NodePosition,
  type PublishStatus,
} from '@/entities/admin-graph';

const nodeTypes: NodeTypes = {
  adminSkill: AdminSkillNode,
};

/**
 * Те же параметры оформления, что на студенческой карте
 * (features/skill-map/ui/SkillMapCanvas), — редактор выглядит как финальная карта.
 */
const EDGE_STYLE = { stroke: '#C5CBD6', strokeWidth: 2 };
const EDGE_ACTIVE_STROKE_WIDTH = 4;
const EDGE_ACTIVE_MARKER_SIZE = 20;
const EDGE_MARKER_SIZE = 14;
const RECOMMENDED_DASH = '5 5';

/** Цвет связи совпадает со статусом узла, в который она входит (как у студента). */
const publishStateColor: Record<PublishStatus, string> = {
  published: '#218166',
  modified: '#5357D9',
  new: '#A66B17',
  draft: '#C5CBD6',
};

type Props = {
  nodes: AdminGraphNode[];
  edges: AdminGraphEdge[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Сохраняет координаты узла после drag&drop (PATCH /admin/skills/{id}/position). */
  onNodeMove: (skillId: string, x: number, y: number) => void;
};

function toFlowNodes(
  nodes: AdminGraphNode[],
  positions: Map<string, NodePosition>,
  selectedId: string | null
): Node<AdminNodeData>[] {
  return nodes.map((node) => ({
    id: node.id,
    type: 'adminSkill',
    position: positions.get(node.id) ?? { x: 0, y: 0 },
    selected: node.id === selectedId,
    data: {
      title: node.title,
      subtitle: node.subtitle,
      publishState: node.publishState,
    },
  }));
}

function toFlowEdges(
  edges: AdminGraphEdge[],
  nodes: AdminGraphNode[],
  selectedId: string | null
): Edge[] {
  const colorByNodeId = new Map(
    nodes.map((node) => [node.id, publishStateColor[node.publishState]])
  );
  const hasSelection = selectedId != null;

  return edges.map((edge) => {
    const color = colorByNodeId.get(edge.skillId) ?? EDGE_STYLE.stroke;
    // При выбранном узле его входящие и исходящие связи выделяются,
    // остальные приглушаются, чтобы фокус был на выбранном навыке.
    const isConnected =
      hasSelection &&
      (edge.prerequisiteId === selectedId || edge.skillId === selectedId);
    const isDimmed = hasSelection && !isConnected;
    const markerSize = isConnected ? EDGE_ACTIVE_MARKER_SIZE : EDGE_MARKER_SIZE;

    return {
      id: edge.id,
      source: edge.prerequisiteId,
      target: edge.skillId,
      type: 'default',
      animated: false,
      zIndex: isConnected ? 1000 : 0,
      className: isDimmed ? 'skill-edge skill-edge-dimmed' : 'skill-edge',
      style: {
        ...EDGE_STYLE,
        stroke: color,
        strokeWidth: isConnected
          ? EDGE_ACTIVE_STROKE_WIDTH
          : EDGE_STYLE.strokeWidth,
        ...(edge.depType === 'recommended'
          ? { strokeDasharray: RECOMMENDED_DASH }
          : {}),
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: markerSize,
        height: markerSize,
        color,
      },
    };
  });
}

export function AdminGraphCanvas({
  nodes,
  edges,
  selectedId,
  onSelect,
  onNodeMove,
}: Props) {
  const positions = useMemo(() => buildNodePositions(nodes), [nodes]);
  const flowNodes = useMemo(
    () => toFlowNodes(nodes, positions, selectedId),
    [nodes, positions, selectedId]
  );
  const flowEdges = useMemo(
    () => toFlowEdges(edges, nodes, selectedId),
    [edges, nodes, selectedId]
  );

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState(flowNodes);

  // Пересинхронизация после загрузки графа, создания/удаления узлов,
  // правки навыка и drag&drop.
  const layoutKey = useMemo(
    () =>
      nodes
        .map(
          (n) =>
            `${n.id}:${n.posX ?? 'auto'}:${n.posY ?? 'auto'}:${n.publishState}:${n.title}:${n.subtitle}`
        )
        .join('|'),
    [nodes]
  );

  useEffect(() => {
    setRfNodes(flowNodes.map((node) => ({ ...node, data: { ...node.data } })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey, setRfNodes]);

  const onNodeClick = useCallback(
    (_: ReactMouseEvent, node: Node) => onSelect(node.id),
    [onSelect]
  );

  const onPaneClick = useCallback(() => onSelect(null), [onSelect]);

  const onNodeDragStop = useCallback(
    (_: unknown, node: Node) => onNodeMove(node.id, node.position.x, node.position.y),
    [onNodeMove]
  );

  return (
    <div className="relative h-[560px] w-full rounded-2xl border border-border bg-[#F8F9FC]">
      <ReactFlow
        nodes={rfNodes}
        edges={flowEdges}
        onNodesChange={onNodesChange}
        nodeTypes={nodeTypes}
        onNodeClick={onNodeClick}
        onNodeDragStop={onNodeDragStop}
        onPaneClick={onPaneClick}
        fitView
        fitViewOptions={{ padding: 0.2, maxZoom: 0.9 }}
        minZoom={0.3}
        maxZoom={1.5}
        connectionLineType={ConnectionLineType.Bezier}
        nodesDraggable
        nodesConnectable={false}
        elementsSelectable
        defaultEdgeOptions={{ type: 'default', style: EDGE_STYLE }}
      >
        <Background gap={20} size={1} color="#E3E7F0" />
        <Controls
          showInteractive={false}
          className="!overflow-hidden !rounded-xl !border !border-border !bg-surface !shadow-soft"
        />
        <MiniMap
          nodeStrokeWidth={2}
          className="!overflow-hidden !rounded-xl !border !border-border !bg-surface"
          maskColor="rgba(246,247,251,0.7)"
        />
      </ReactFlow>
      {nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center text-body text-secondary">
          В графе пока нет навыков. Нажмите «Добавить навык», чтобы создать первый
          узел.
        </div>
      )}
    </div>
  );
}
