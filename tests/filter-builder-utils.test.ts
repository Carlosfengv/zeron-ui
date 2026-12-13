import { describe, expect, it } from "vitest";
import {
  createFilterClause,
  createFilterPredicate,
  defaultOperatorForField,
  matchesFilter,
  normaliseValueForOperator,
  operatorNeedsValue,
  parseFilterState,
  serializeFilterState,
  validateFilterValue,
} from "../packages/ui/src/components/filter-builder/filter-utils";
import type {
  FilterField,
  FilterState,
} from "../packages/ui/src/components/filter-builder/filter-types";

const fields: FilterField[] = [
  { id: "name", label: "Name", type: "text" },
  { id: "amount", label: "Amount", type: "number", min: 0, max: 100 },
  { id: "status", label: "Status", type: "select" },
  { id: "tags", label: "Tags", type: "multiSelect" },
  { id: "createdAt", label: "Created", type: "dateRange" },
];

const hostFields: FilterField[] = [
  {
    id: "folder",
    label: "Folder",
    type: "text",
    operators: [{ value: "under", label: "Under folder" }],
  },
];

describe("FilterBuilder state utilities", () => {
  it("creates clauses from type-specific defaults", () => {
    expect(defaultOperatorForField(fields[0]!)).toBe("contains");
    expect(defaultOperatorForField(fields[2]!)).toBe("is");
    expect(defaultOperatorForField(fields[4]!)).toBe("isBetween");
    expect(createFilterClause(fields[1]!, "amount-filter")).toEqual({
      id: "amount-filter",
      field: "amount",
      operator: "equals",
    });
  });

  it("normalises incompatible values when the operator changes", () => {
    expect(normaliseValueForOperator("2026-01-20", "isBetween")).toEqual({ from: "2026-01-20" });
    expect(normaliseValueForOperator([10, 20], "greaterThan")).toBe(10);
    expect(normaliseValueForOperator("unused", "isEmpty")).toBeUndefined();
  });

  it("validates numeric and date-range values", () => {
    expect(validateFilterValue(fields[1]!, "isBetween", [20, 10])).toMatchObject({ valid: false });
    expect(validateFilterValue(fields[1]!, "equals", 101)).toMatchObject({ valid: false });
    expect(validateFilterValue(fields[4]!, "isBetween", { from: "2026-03-10", to: "2026-03-01" })).toMatchObject({ valid: false });
    expect(validateFilterValue(fields[4]!, "isBetween", { from: "2026-03-01", to: "2026-03-10" })).toEqual({ valid: true });
  });

  it("round-trips only known, valid filter clauses", () => {
    const state: FilterState = {
      logic: "and",
      filters: [
        { id: "name", field: "name", operator: "contains", value: "zeron" },
        { id: "bad", field: "missing", operator: "contains", value: "discard" },
      ],
    };
    expect(parseFilterState(serializeFilterState(state), fields)).toEqual({
      state: { logic: "and", filters: [state.filters[0]] },
    });
    expect(parseFilterState("not json", fields)).toMatchObject({ error: "Invalid filter state." });
  });

  it("accepts host operators without changing their values", () => {
    expect(defaultOperatorForField(hostFields[0]!)).toBe("under");
    expect(operatorNeedsValue("under")).toBe(true);
    expect(operatorNeedsValue("isEmpty")).toBe(false);
    expect(normaliseValueForOperator(["root", "child"], "under")).toEqual(["root", "child"]);
  });

  it("round-trips JSON-safe clause metadata and rejects invalid metadata", () => {
    const state: FilterState = {
      logic: "and",
      filters: [{
        id: "folder-filter",
        field: "folder",
        operator: "under",
        value: "folder-1",
        meta: { dimensionKey: "quality", nested: { enabled: true } },
      }],
    };

    expect(parseFilterState(serializeFilterState(state), hostFields)).toEqual({ state });
    expect(parseFilterState(JSON.stringify({
      logic: "and",
      filters: [{
        id: "invalid-meta",
        field: "folder",
        operator: "under",
        value: "folder-1",
        meta: ["not", "an", "object"],
      }],
    }), hostFields)).toEqual({ state: { logic: "and", filters: [] } });
  });
});

describe("FilterBuilder client predicate", () => {
  it.each([
    { row: ["a", "b"], query: ["b"], hit: true },
    { row: ["a", "b"], query: ["a,b"], hit: false },
    { row: ["a,b"], query: ["a,b"], hit: true },
    { row: [], query: ["b"], hit: false },
    { row: 0, query: ["0"], hit: true },
    { row: false, query: ["false"], hit: true },
    { row: "a", query: ["b"], hit: false },
  ])("matches individual values rather than joined strings: $row", ({ row, query, hit }) => {
    const clause = { id: "tag", field: "tags", value: query };
    expect(matchesFilter(row, { ...clause, operator: "isAnyOf" })).toBe(hit);
    expect(matchesFilter(row, { ...clause, operator: "isNoneOf" })).toBe(!hit);
  });

  it("reads saved single-day intervals without widening them or losing metadata", () => {
    const dateField = { id: "due", type: "date", label: "Due" } as const;
    const day = "2028-02-29";
    const clause = { id: "when", field: "due", operator: "isBetween", value: day, meta: { source: "saved" } };
    const saved = serializeFilterState({ logic: "and", filters: [clause] });
    const { state } = parseFilterState(saved, [dateField]);
    expect(state.filters).toEqual([{ ...clause, value: { from: day, to: day } }]);
    for (const filters of [state.filters, [clause]]) {
      const match = createFilterPredicate({ fields: [dateField], filters });
      expect(match({ due: day })).toBe(true);
      expect(match({ due: "2028-02-28" })).toBe(false);
      expect(match({ due: "2028-03-01" })).toBe(false);
    }
    expect(clause.value).toBe(day);
  });

  it("validates calendar dates and keeps open intervals inclusive", () => {
    const date = { id: "due", type: "date", label: "Due" } as const;
    for (const value of [{ from: "", to: "" }, { from: "2026-02-29" }, { to: "bad" }, [1, 2]]) {
      expect(validateFilterValue(date, "isBetween", value).valid).toBe(false);
      const saved = JSON.stringify({ logic: "and", filters: [{ id: "bad", field: "due", operator: "isBetween", value }] });
      expect(parseFilterState(saved, [date]).error).toBe("Invalid date range.");
    }
    for (const value of [{ from: "2028-02-29" }, { to: "2028-02-29" }]) {
      const clause = { id: "when", field: "due", operator: "isBetween", value };
      expect(validateFilterValue(date, "isBetween", value).valid).toBe(true);
      expect(matchesFilter("2028-02-29", clause)).toBe(true);
      expect(matchesFilter(null, clause)).toBe(false);
    }
  });

  it("supports text, multi-select, ranges, and empty filter sets", () => {
    expect(matchesFilter(["enterprise", "priority"], {
      id: "tags",
      field: "tags",
      operator: "includesAll",
      value: ["priority"],
    })).toBe(true);

    const predicate = createFilterPredicate<{ name: string; amount: number }>({
      fields,
      filters: [
        { id: "name", field: "name", operator: "contains", value: "zer" },
        { id: "amount", field: "amount", operator: "isBetween", value: [10, 20] },
      ],
    });
    expect(predicate({ name: "Zeron UI", amount: 16 })).toBe(true);
    expect(predicate({ name: "Zeron UI", amount: 25 })).toBe(false);

    const emptyPredicate = createFilterPredicate<{ name: string }>({ fields, filters: [], logic: "or" });
    expect(emptyPredicate({ name: "Anything" })).toBe(true);
  });
});
