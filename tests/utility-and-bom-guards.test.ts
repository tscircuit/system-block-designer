import { expect, test } from "bun:test"
import { createBomArtifacts } from "../lib/bom/createBomArtifacts"
import { createBomCsv } from "../lib/bom/createBomCsv"
import type { BomViewRow } from "../lib/bom/types"
import { contain } from "../lib/pdfgen/layout"
import type { CircuitJson } from "../lib/system-blocks/resolveSystemJsonToCircuitJson"
import type { SystemJson } from "../lib/system-json/system-json"
import { systemJsonToSvgSnapshot } from "../lib/system-json/system-json-to-svg"
import { getBendCount } from "../lib/system-trace-solver/geometry"
import { pathPointsToSvgPath } from "../lib/utils/pathPointsToSvgPath"

test("pathPointsToSvgPath handles empty points and clamps negative corner radius", () => {
  expect(pathPointsToSvgPath([])).toBe("")

  const path = pathPointsToSvgPath(
    [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ],
    -5,
  )
  // With radius clamped to 0, corner start/end stay at (10, 0) rather than
  // overshooting past x=10 to x=15 and y=-5.
  expect(path).not.toContain("15")
  expect(path).not.toContain("-5")
})

test("systemJsonToSvgSnapshot ignores Object.prototype keys in block icon lookup", () => {
  const input: SystemJson[] = [
    {
      type: "system_diagram",
      system_diagram_id: "diagram_0",
      name: "Proto Icon Test",
    },
    {
      type: "system_block",
      system_diagram_id: "diagram_0",
      system_block_id: "block_0",
      center: { x: 100, y: 100 },
      size: { width: 120, height: 80 },
      label: "Controller",
      icon: "toString",
    },
  ]

  const svg = systemJsonToSvgSnapshot(input)
  expect(svg).not.toContain("function toString")
})

test("contain returns zero dimensions instead of NaN for non-positive source or target sizes", () => {
  expect(contain(0, 100, 400, 300)).toEqual({ width: 0, height: 0 })
  expect(contain(100, 0, 400, 300)).toEqual({ width: 0, height: 0 })
  expect(contain(-10, 100, 400, 300)).toEqual({ width: 0, height: 0 })
  expect(contain(100, 100, 0, 300)).toEqual({ width: 0, height: 0 })
})

test("createBomCsv replaces standalone carriage returns in CSV cells", () => {
  const rows: BomViewRow[] = [
    {
      manufacturer: "TI",
      mpn: "TEST1",
      packageName: "0402",
      value: "10 kOhm",
      quantity: "1",
      functionalBlock: "Power",
      partName: "Line1\rLine2",
      lifecycle: "Active",
      unitPrice: "0.1 USD",
      stock: "100",
    },
  ]

  const csv = createBomCsv(rows, "Consolidated")
  expect(csv).not.toContain("\r")
  expect(csv).toContain("Line1 Line2")
})

test("createBomArtifacts selects highest qualifying tier when quantity exceeds finite price breaks", async () => {
  const systemJson: SystemJson[] = [
    {
      type: "system_diagram",
      system_diagram_id: "d0",
      name: "Tier Test",
    },
    {
      type: "system_block",
      system_diagram_id: "d0",
      system_block_id: "b0",
      center: { x: 0, y: 0 },
      size: { width: 100, height: 80 },
      label: "Power",
    },
  ]
  const circuitJson: CircuitJson = [
    {
      type: "source_group",
      source_group_id: "g0",
      name: "b0",
      is_subcircuit: true,
    },
    ...[0, 1, 2].map((i) => ({
      type: "source_component" as const,
      source_component_id: `sc_${i}`,
      source_group_id: "g0",
      ftype: "simple_resistor" as const,
      name: `R${i + 1}`,
      resistance: 1000,
      supplier_part_numbers: { jlcpcb: ["C9999"] },
    })),
    ...[0, 1, 2].map((i) => ({
      type: "pcb_component" as const,
      pcb_component_id: `pc_${i}`,
      source_component_id: `sc_${i}`,
      do_not_place: false,
    })),
  ]

  const artifacts = await createBomArtifacts({
    systemJson,
    circuitJson,
    generatedAt: new Date("2026-06-26T12:00:00Z"),
    resolveSupplierPartDetails: async () => ({
      mpn: "RC0402-1K",
      description: "1 kOhm resistor",
      lifecycle: "Active",
      stock: 500,
      prices: [
        { qFrom: 1, qTo: 1, price: 1.0 },
        { qFrom: 2, qTo: 2, price: 0.25 },
      ],
    }),
  })

  // Quantity is 3, which exceeds the highest finite qTo (2), so it should use
  // the qFrom=2 tier (0.25 USD), not fall back to prices[0] (1 USD).
  expect(artifacts.rows[0]?.unitPrice).toBe("0.25 USD")
})

test("getBendCount ignores consecutive duplicate points along a straight segment", () => {
  expect(
    getBendCount([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 10 },
    ]),
  ).toBe(0)
  expect(
    getBendCount([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]),
  ).toBe(1)
})
