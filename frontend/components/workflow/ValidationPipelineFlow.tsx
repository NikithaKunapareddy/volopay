"use client";

import React, { useMemo } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Edge,
  MarkerType,
  Node,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ValidationFinding, ValidationRun } from "@/types";

interface Props {
  invoiceNumber: string;
  latestRun: ValidationRun | null;
  findings: ValidationFinding[];
}

function stageState(
  findings: ValidationFinding[],
  categories: string[],
  hasRun: boolean
): "PASSED" | "FAILED" | "WARNING" | "PENDING" {
  if (!hasRun) return "PENDING";
  const matched = findings.filter(
    (f) => f.status === "OPEN" && categories.includes(f.category)
  );
  if (matched.some((f) => f.severity === "ERROR")) return "FAILED";
  if (matched.some((f) => f.severity === "WARNING")) return "WARNING";
  return "PASSED";
}

function nodeStyle(state: "PASSED" | "FAILED" | "WARNING" | "PENDING") {
  const border =
    state === "PASSED"
      ? "#24C7A4"
      : state === "FAILED"
        ? "#F16A73"
        : state === "WARNING"
          ? "#F3B44B"
          : "#39D6E8";
  return {
    background: "#152238",
    color: "#F4F7FC",
    border: `1.5px solid ${border}`,
    borderRadius: "12px",
    padding: "10px 14px",
    fontSize: "12px",
    fontWeight: 600,
    width: 220,
    boxShadow: `0 0 18px -6px ${border}66`,
  };
}

export function ValidationPipelineFlow({ invoiceNumber, latestRun, findings }: Props) {
  const hasRun = Boolean(latestRun);

  const { nodes, edges } = useMemo(() => {
    const sFields = stageState(findings, ["REQUIRED_FIELDS", "DUPLICATE_CHECK", "DATE_CHECK", "GSTIN_CHECK"], hasRun);
    const sPo = stageState(findings, ["PURCHASE_ORDER", "PO_MATCHING", "QUANTITY_CHECK", "GOODS_RECEIPT"], hasRun);
    const sPrice = stageState(findings, ["PRICE_CHECK", "ARITHMETIC"], hasRun);
    const sDocs = stageState(findings, ["BUYER_REQUIREMENTS"], hasRun);
    const sDecision: "PASSED" | "FAILED" | "WARNING" | "PENDING" = !hasRun
      ? "PENDING"
      : latestRun?.overall_status === "READY_FOR_SUBMISSION"
        ? "PASSED"
        : latestRun?.overall_status === "NEEDS_REVIEW"
          ? "WARNING"
          : "FAILED";

    const builtNodes: Node[] = [
      {
        id: "start",
        position: { x: 240, y: 10 },
        data: { label: `Trigger • ${invoiceNumber}` },
        style: nodeStyle("PASSED"),
      },
      {
        id: "fields",
        position: { x: 240, y: 95 },
        data: { label: `Identity & GST Checks (${sFields})` },
        style: nodeStyle(sFields),
      },
      {
        id: "po",
        position: { x: 60, y: 195 },
        data: { label: `PO & GRN Matching (${sPo})` },
        style: nodeStyle(sPo),
      },
      {
        id: "price",
        position: { x: 420, y: 195 },
        data: { label: `Price & Decimal Math (${sPrice})` },
        style: nodeStyle(sPrice),
      },
      {
        id: "docs",
        position: { x: 240, y: 295 },
        data: { label: `Storage Evidence Check (${sDocs})` },
        style: nodeStyle(sDocs),
      },
      {
        id: "decision",
        position: { x: 240, y: 390 },
        data: {
          label: `Readiness: ${latestRun?.overall_status?.replace(/_/g, " ") || "PENDING"}`,
        },
        style: nodeStyle(sDecision),
      },
    ];

    const edgeColor = "#39D6E8";
    const builtEdges: Edge[] = [
      { id: "e1", source: "start", target: "fields", animated: true, style: { stroke: edgeColor }, markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor } },
      { id: "e2", source: "fields", target: "po", animated: true, style: { stroke: edgeColor }, markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor } },
      { id: "e3", source: "fields", target: "price", animated: true, style: { stroke: edgeColor }, markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor } },
      { id: "e4", source: "po", target: "docs", animated: true, style: { stroke: edgeColor }, markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor } },
      { id: "e5", source: "price", target: "docs", animated: true, style: { stroke: edgeColor }, markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor } },
      { id: "e6", source: "docs", target: "decision", animated: true, style: { stroke: edgeColor }, markerEnd: { type: MarkerType.ArrowClosed, color: edgeColor } },
    ];
    return { nodes: builtNodes, edges: builtEdges };
  }, [invoiceNumber, latestRun, findings, hasRun]);

  return (
    <div className="h-[460px] w-full overflow-hidden rounded-xl border border-[#24344D] bg-[#0B1220]">
      <ReactFlow nodes={nodes} edges={edges} fitView proOptions={{ hideAttribution: true }}>
        <Background variant={BackgroundVariant.Dots} gap={18} size={1} color="#283B5B" />
        <Controls />
      </ReactFlow>
    </div>
  );
}
