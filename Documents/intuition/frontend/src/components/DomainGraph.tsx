import { useEffect, useRef } from "react";
import * as d3 from "d3";
import { DEMO_DOMAIN_GRAPH, type DomainNode } from "../lib/delegation";

interface Props {
  highlightedDomains?: string[];
}

interface SimNode extends d3.SimulationNodeDatum, DomainNode {}
interface SimEdge extends d3.SimulationLinkDatum<SimNode> {
  label: string;
}

export function DomainGraph({ highlightedDomains = [] }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = d3.select(svgRef.current!);
    svg.selectAll("*").remove();

    const width = 500;
    const height = 300;

    svg.attr("viewBox", `0 0 ${width} ${height}`);

    const nodeMap = new Map<string, SimNode>(
      DEMO_DOMAIN_GRAPH.nodes.map((n) => [n.id, { ...n }]),
    );
    const nodes: SimNode[] = Array.from(nodeMap.values());
    const links: SimEdge[] = DEMO_DOMAIN_GRAPH.edges.map((e) => ({
      source: nodeMap.get(e.source)!,
      target: nodeMap.get(e.target)!,
      label: e.label,
    }));

    const sim = d3
      .forceSimulation<SimNode>(nodes)
      .force("link", d3.forceLink<SimNode, SimEdge>(links).id((d) => d.id).distance(100))
      .force("charge", d3.forceManyBody<SimNode>().strength(-200))
      .force("center", d3.forceCenter(width / 2, height / 2));

    // Arrow marker
    svg
      .append("defs")
      .append("marker")
      .attr("id", "arrow")
      .attr("viewBox", "0 -5 10 10")
      .attr("refX", 22)
      .attr("refY", 0)
      .attr("markerWidth", 6)
      .attr("markerHeight", 6)
      .attr("orient", "auto")
      .append("path")
      .attr("d", "M0,-5L10,0L0,5")
      .attr("fill", "#6366f1");

    const link = svg
      .append("g")
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke", "#6366f1")
      .attr("stroke-opacity", 0.5)
      .attr("stroke-width", 1.5)
      .attr("marker-end", "url(#arrow)");

    const node = svg
      .append("g")
      .selectAll("circle")
      .data(nodes)
      .join("circle")
      .attr("r", 18)
      .attr("fill", (d: SimNode) => (highlightedDomains.includes(d.id) ? "#6366f1" : "#1e1e2e"))
      .attr("stroke", (d: SimNode) => (highlightedDomains.includes(d.id) ? "#a5b4fc" : "#6366f1"))
      .attr("stroke-width", 2);

    const dragBehavior = d3
      .drag<SVGCircleElement, SimNode>()
      .on("start", (event, d) => {
        if (!event.active) sim.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on("drag", (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on("end", (event, d) => {
        if (!event.active) sim.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    node.call(dragBehavior as any);

    const label = svg
      .append("g")
      .selectAll("text")
      .data(nodes)
      .join("text")
      .text((d: SimNode) => d.label)
      .attr("font-size", 11)
      .attr("fill", "#cdd6f4")
      .attr("text-anchor", "middle")
      .attr("dy", "0.35em")
      .attr("pointer-events", "none");

    sim.on("tick", () => {
      link
        .attr("x1", (d) => ((d.source as SimNode).x ?? 0))
        .attr("y1", (d) => ((d.source as SimNode).y ?? 0))
        .attr("x2", (d) => ((d.target as SimNode).x ?? 0))
        .attr("y2", (d) => ((d.target as SimNode).y ?? 0));

      node.attr("cx", (d: SimNode) => d.x ?? 0).attr("cy", (d: SimNode) => d.y ?? 0);
      label.attr("x", (d: SimNode) => d.x ?? 0).attr("y", (d: SimNode) => d.y ?? 0);
    });

    return () => { sim.stop(); };
  }, [highlightedDomains]);

  return (
    <div style={{ background: "#11111b", borderRadius: 12, padding: 8 }}>
      <svg ref={svgRef} style={{ width: "100%", height: 300 }} />
      <p style={{ fontSize: 11, color: "#a6adc8", textAlign: "center", margin: "4px 0 0" }}>
        Arrows represent <em>is a sub-domain of</em> relationships seeded in Intuition.
        Drag nodes to explore.
      </p>
    </div>
  );
}
