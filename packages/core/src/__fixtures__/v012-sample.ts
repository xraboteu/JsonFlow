import type { Diagram } from "../types.js";

/** Canonical v0.1.2-style diagram (no ports / data). */
export const v012Architecture: Diagram = {
  direction: "LR",
  nodes: [
    { id: "api", label: "API", type: "service" },
    { id: "queue", label: "RabbitMQ", type: "queue" },
    { id: "worker", label: "Worker", type: "service" },
    { id: "db", label: "PostgreSQL", type: "database" },
  ],
  edges: [
    { from: "api", to: "queue" },
    { from: "queue", to: "worker" },
    { from: "worker", to: "db", label: "EF Core" },
  ],
};
