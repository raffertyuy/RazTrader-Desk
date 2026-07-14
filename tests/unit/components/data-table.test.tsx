import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DataTable, DataTableValue, type DataTableColumn } from "@/components/ui/data-table";
import {
  defaultTableWidths,
  loadTableWidths,
  persistTableWidths,
  resetTableWidths,
  tableLayoutStorageKey,
  type TableLayoutColumn,
  type TableLayoutStorage,
} from "@/components/ui/table-layout";

interface Row {
  readonly id: string;
  readonly name: string;
  readonly value: string;
}

const rows: readonly Row[] = [
  { id: "first", name: "First row", value: "123" },
  { id: "second", name: "Second row", value: "456" },
];

const columns: readonly DataTableColumn<Row>[] = [
  {
    id: "name",
    header: "Name",
    defaultWidth: 160,
    minWidth: 120,
    maxWidth: 240,
    resizable: true,
    pinned: "start",
    cell: (row) => row.name,
  },
  {
    id: "value",
    header: "Value",
    defaultWidth: 112,
    minWidth: 88,
    maxWidth: 176,
    resizable: true,
    align: "numeric",
    cell: (row) => row.value,
  },
];

const layoutColumns: readonly TableLayoutColumn[] = columns.map((column) => ({
  id: column.id,
  defaultWidth: column.defaultWidth!,
  minWidth: column.minWidth!,
  maxWidth: column.maxWidth!,
}));

function renderTable(
  options: Readonly<{
    tableId?: string;
    onMoveRow?: (row: Row, offset: -1 | 1) => Promise<void>;
  }> = {},
) {
  return render(
    <DataTable
      caption="Example values"
      tableId={options.tableId ?? "example"}
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.id}
      getRowLabel={(row) => row.name}
      onMoveRow={options.onMoveRow}
    />,
  );
}

function deferred(): {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (reason?: unknown) => void;
} {
  let resolve!: () => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

describe("table layout persistence", () => {
  beforeEach(() => window.localStorage.clear());

  it("validates declarations and safely clamps only known stored integer widths", () => {
    window.localStorage.setItem(
      tableLayoutStorageKey("example"),
      JSON.stringify({
        version: 1,
        widths: { name: 999, value: "wide", unknown: 500 },
      }),
    );

    expect(loadTableWidths("example", layoutColumns, window.localStorage)).toEqual({
      name: 240,
      value: 112,
    });
    expect(() =>
      defaultTableWidths([{ id: "broken", defaultWidth: 90, minWidth: 100, maxWidth: 200 }]),
    ).toThrow(/default width/i);

    window.localStorage.setItem(
      tableLayoutStorageKey("example"),
      JSON.stringify({ version: 2, widths: { name: 200 } }),
    );
    expect(loadTableWidths("example", layoutColumns, window.localStorage)).toEqual({
      name: 160,
      value: 112,
    });
  });

  it("keeps storage exceptions optional and isolates table keys", () => {
    const throwingStorage: TableLayoutStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };

    expect(loadTableWidths("first", layoutColumns, throwingStorage)).toEqual({
      name: 160,
      value: 112,
    });
    expect(() =>
      persistTableWidths("first", layoutColumns, { name: 200, value: 112 }, throwingStorage),
    ).not.toThrow();
    expect(() => resetTableWidths("first", throwingStorage)).not.toThrow();

    persistTableWidths("first", layoutColumns, { name: 200, value: 112 }, window.localStorage);
    expect(loadTableWidths("first", layoutColumns, window.localStorage).name).toBe(200);
    expect(loadTableWidths("second", layoutColumns, window.localStorage).name).toBe(160);
  });
});

describe("DataTable resizing", () => {
  beforeEach(() => window.localStorage.clear());

  it("supports bounded keyboard resizing, persistence, per-column restore, and table reset", async () => {
    const { unmount } = renderTable();
    const nameHandle = await screen.findByRole("separator", { name: "Resize Name column" });

    expect(nameHandle).toHaveAttribute("aria-valuenow", "160");
    fireEvent.keyDown(nameHandle, { key: "ArrowRight" });
    expect(nameHandle).toHaveAttribute("aria-valuenow", "168");
    expect(JSON.parse(window.localStorage.getItem(tableLayoutStorageKey("example"))!)).toEqual({
      version: 1,
      widths: { name: 168 },
    });

    fireEvent.keyDown(nameHandle, { key: "ArrowRight", shiftKey: true });
    expect(nameHandle).toHaveAttribute("aria-valuenow", "200");
    fireEvent.keyDown(nameHandle, { key: "Home" });
    expect(nameHandle).toHaveAttribute("aria-valuenow", "160");
    expect(window.localStorage.getItem(tableLayoutStorageKey("example"))).toBeNull();

    fireEvent.keyDown(nameHandle, { key: "ArrowLeft", shiftKey: true });
    fireEvent.keyDown(nameHandle, { key: "ArrowLeft", shiftKey: true });
    expect(nameHandle).toHaveAttribute("aria-valuenow", "120");
    unmount();

    renderTable();
    expect(await screen.findByRole("separator", { name: "Resize Name column" })).toHaveAttribute(
      "aria-valuenow",
      "120",
    );
    fireEvent.click(screen.getByRole("button", { name: "Reset column widths" }));
    expect(screen.getByRole("separator", { name: "Resize Name column" })).toHaveAttribute(
      "aria-valuenow",
      "160",
    );
    expect(window.localStorage.getItem(tableLayoutStorageKey("example"))).toBeNull();
  });

  it("paints pointer movement locally and persists only when the drag commits", async () => {
    renderTable();
    const handle = await screen.findByRole("separator", { name: "Resize Name column" });

    fireEvent.pointerDown(handle, { button: 0, clientX: 100, pointerId: 7 });
    fireEvent.pointerMove(handle, { clientX: 150, pointerId: 7 });
    expect(handle).toHaveAttribute("aria-valuenow", "210");
    expect(window.localStorage.getItem(tableLayoutStorageKey("example"))).toBeNull();

    fireEvent.pointerUp(handle, { clientX: 150, pointerId: 7 });
    await waitFor(() =>
      expect(window.localStorage.getItem(tableLayoutStorageKey("example"))).not.toBeNull(),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Name width 210 pixels.");
  });

  it("does not add a tab stop to every clipped value", () => {
    render(
      <DataTable
        caption="Full values"
        columns={[
          {
            id: "name",
            header: "Name",
            cell: (row: Row) => <DataTableValue value={row.name} />,
          },
        ]}
        rows={rows}
        getRowKey={(row) => row.id}
        getRowLabel={(row) => row.name}
      />,
    );

    for (const cell of screen.getAllByRole("rowheader")) {
      expect(within(cell).getByText(/row$/i)).not.toHaveAttribute("tabindex");
    }
  });
});

describe("DataTable asynchronous row movement", () => {
  beforeEach(() => window.localStorage.clear());

  it("disables every move control and announces success only after confirmation", async () => {
    const pending = deferred();
    const onMoveRow = vi.fn(() => pending.promise);
    renderTable({ onMoveRow });

    fireEvent.click(screen.getByRole("button", { name: "Move First row down" }));
    expect(onMoveRow).toHaveBeenCalledWith(rows[0], 1);
    for (const button of screen.getAllByRole("button", { name: /^Move / })) {
      expect(button).toBeDisabled();
    }
    expect(screen.queryByText(/First row moved/i)).not.toBeInTheDocument();

    pending.resolve();
    await screen.findByText("First row moved to position 2.");
    expect(screen.getByRole("button", { name: "Move First row down" })).toBeEnabled();
  });

  it("does not announce a rejected movement", async () => {
    const pending = deferred();
    renderTable({ onMoveRow: () => pending.promise });

    fireEvent.click(screen.getByRole("button", { name: "Move First row down" }));
    pending.reject(new Error("conflict"));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Move First row down" })).toBeEnabled(),
    );
    expect(screen.queryByText(/First row moved/i)).not.toBeInTheDocument();
  });
});
