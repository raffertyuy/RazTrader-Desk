# IBKR Hybrid CI — FAIL

- Commit tested: `14072dbbdc936613ce2d08edd054b44448ba3ba6`
- Last stage: `npm run test:e2e`
- Node: `v24.18.0`

```text
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-row",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "tr.data-table-module__MlXFEa__row",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-row",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        }
      ]
    }

    expect(received).toBeLessThanOrEqual(expected)

    Expected: <= 1281
    Received:    1297

       at support/local-app-fixture.ts:639

      637 |   }));
      638 |   const diagnostic = `${label}: horizontal dimensions\n${JSON.stringify(dimensions, null, 2)}`;
    > 639 |   expect(dimensions.documentWidth, diagnostic).toBeLessThanOrEqual(dimensions.viewport + 1);
          |                                                ^
      640 |   expect(dimensions.bodyWidth, diagnostic).toBeLessThanOrEqual(dimensions.viewport + 1);
      641 | }
      642 |
        at expectNoHorizontalOverflow (/home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/e2e/support/local-app-fixture.ts:639:48)
        at /home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/e2e/multi-currency-portfolio.spec.ts:94:3

    Error Context: test-results/multi-currency-portfolio-t-95286-scloses-complete-sourced-FX-desktop-chromium-retry1/error-context.md

    Retry #2 ───────────────────────────────────────────────────────────────────────────────────────

    Error: Portfolio Overview workspace: horizontal dimensions
    {
      "viewport": 1280,
      "rootClientWidth": 1280,
      "documentWidth": 1297,
      "bodyClientWidth": 1280,
      "bodyWidth": 1280,
      "shell": {
        "clientWidth": 1280,
        "scrollWidth": 1280,
        "left": 0,
        "right": 1280,
        "width": 1280,
        "computedWidth": "1280px",
        "minWidth": "0px",
        "maxWidth": "none",
        "overflowX": "hidden"
      },
      "viewportOverflow": [
        {
          "element": "table.data-table-module__MlXFEa__table.data-table-module__MlXFEa__tableConfigured",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table",
          "position": "static",
          "minWidth": "1992px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "colgroup",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-column-group",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "col",
          "overflow": 1037,
          "clientWidth": 104,
          "scrollWidth": 104,
          "left": 2213,
          "right": 2317,
          "width": 104,
          "display": "table-column",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "thead",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-header-group",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "tr",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-row",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "tbody",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-row-group",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "tr.data-table-module__MlXFEa__row",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-row",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "tr.data-table-module__MlXFEa__row",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-row",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "tr.data-table-module__MlXFEa__row",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-row",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "tr.data-table-module__MlXFEa__row",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-row",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "tr.data-table-module__MlXFEa__row",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-row",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        },
        {
          "element": "tr.data-table-module__MlXFEa__row",
          "overflow": 1037,
          "clientWidth": 1992,
          "scrollWidth": 1992,
          "left": 325,
          "right": 2317,
          "width": 1992,
          "display": "table-row",
          "position": "static",
          "minWidth": "0px",
          "maxWidth": "none",
          "overflowX": "visible",
          "overflowY": "visible",
          "scrollbarGutter": "auto"
        }
      ]
    }

    expect(received).toBeLessThanOrEqual(expected)

    Expected: <= 1281
    Received:    1297

       at support/local-app-fixture.ts:639

      637 |   }));
      638 |   const diagnostic = `${label}: horizontal dimensions\n${JSON.stringify(dimensions, null, 2)}`;
    > 639 |   expect(dimensions.documentWidth, diagnostic).toBeLessThanOrEqual(dimensions.viewport + 1);
          |                                                ^
      640 |   expect(dimensions.bodyWidth, diagnostic).toBeLessThanOrEqual(dimensions.viewport + 1);
      641 | }
      642 |
        at expectNoHorizontalOverflow (/home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/e2e/support/local-app-fixture.ts:639:48)
        at /home/runner/work/RazTrader-Desk/RazTrader-Desk/tests/e2e/multi-currency-portfolio.spec.ts:94:3

    Error Context: test-results/multi-currency-portfolio-t-95286-scloses-complete-sourced-FX-desktop-chromium-retry2/error-context.md

  1 failed
    [desktop-chromium] › tests/e2e/multi-currency-portfolio.spec.ts:78:1 › the routed Portfolio keeps native authority and discloses complete sourced FX
  14 passed (28.0s)
/home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/run-playwright.ts:87
    throw new Error(
          ^

Error: Child process failed with exit code 1.
    at run (/home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/run-playwright.ts:87:11)
    at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
    at async main (/home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/run-playwright.ts:283:7)
    at async <anonymous> (/home/runner/work/RazTrader-Desk/RazTrader-Desk/scripts/run-playwright.ts:310:3)

Node.js v24.18.0
```
