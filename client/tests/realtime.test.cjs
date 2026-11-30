const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

const source = fs.readFileSync("src/hooks/realtime/useRealtime.ts", "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

test("a silent WebSocket reconnects and catches up without reloading", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const tick = (ms) => t.mock.timers.tick(ms);
  let status;
  let cleanup;
  let refetches = 0;
  const sockets = [];
  const document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const window = new EventTarget();

  class Socket {
    static CLOSING = 2;
    readyState = 1;

    constructor() {
      sockets.push(this);
    }

    send(message) {
      assert.deepEqual(JSON.parse(message), { token: "test-token", heartbeat: true });
    }

    close() {
      this.readyState = 3;
      this.onclose?.();
    }

    receive(event) {
      this.onmessage({ data: JSON.stringify(event) });
    }
  }

  const modules = {
    react: { useEffect: (effect) => { cleanup = effect(); } },
    "@tanstack/react-query": {
      useQueryClient: () => ({
        invalidateQueries: ({ refetchType }) => {
          assert.equal(refetchType, "active");
          refetches++;
        },
      }),
    },
    "@/stores/auth.store": {
      useAuthStore: (selector) => selector({ token: "test-token" }),
    },
    zustand: {
      create: () => ({ setState: (state) => { status = state.status; } }),
    },
  };

  const exports = {};
  vm.runInNewContext(outputText, {
    exports, require: (id) => modules[id],
    window, document, navigator: { onLine: true },
    location: { protocol: "http:", host: "localhost:3000" },
    WebSocket: Socket, Date, setTimeout, clearTimeout,
  });
  exports.useRealtime();

  tick(0);
  const first = sockets[0];
  first.onopen();
  first.receive({ kind: "connected", heartbeat: true });
  tick(50);
  assert.equal(status, "live");
  assert.equal(refetches, 1);

  tick(25_000);
  first.receive({ kind: "heartbeat" });
  tick(40_000);
  assert.equal(status, "live");
  assert.equal(refetches, 1, "heartbeats should not refetch data");

  // The socket still looks open and never emits close or error.
  assert.equal(first.readyState, 1);
  tick(20_000);
  assert.equal(status, "offline");
  tick(1_000);
  assert.equal(sockets.length, 2);
  assert.equal(status, "connecting");
  first.receive({ kind: "connected", heartbeat: true });
  assert.equal(status, "connecting", "callbacks from the dead socket are ignored");

  const second = sockets[1];
  second.receive({ kind: "connected", heartbeat: true });
  tick(50);
  assert.equal(status, "live");
  assert.equal(refetches, 2, "reconnection should refetch changes missed while offline");

  document.dispatchEvent(new Event("visibilitychange"));
  tick(50);
  assert.equal(refetches, 3, "returning to a tab should catch up even on an open socket");
  // A suspended tab may advance the clock before its timers are allowed to run.
  t.mock.timers.setTime(Date.now() + 65_000);
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(sockets.length, 3);
  assert.equal(status, "connecting");

  cleanup();
  tick(70_000);
  assert.equal(sockets.length, 3);
});
