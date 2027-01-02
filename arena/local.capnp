using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [(name = "game", worker = (
    compatibilityDate = "2026-10-01",
    modules = [(name = "edge.mjs", esModule = embed "local-edge.mjs"),
               (name = "arena.mjs", esModule = embed "../dist/arena/arena.mjs")],
    bindings = [(name = "ROOM", durableObjectNamespace = (className = "TurboRace"))],
    durableObjectNamespaces = [(className = "TurboRace", uniqueKey = "turbotootlocal", enableSql = true)],
    durableObjectStorage = (localDisk = "storage")
  )), (name = "storage", disk = (writable = true))],
  sockets = [(name = "http", address = "127.0.0.1:0", http = (), service = "game")]
);
