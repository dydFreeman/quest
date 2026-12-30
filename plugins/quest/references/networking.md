# Multiplayer in Godot 4

Guide for stories with `multiplayer=yes`. It uses Godot's high-level API. If a detail is not here, check the documentation
of the version named in `project.godot` instead of relying on memory:
<https://docs.godotengine.org/en/stable/tutorials/networking/high_level_multiplayer.html>

## The four questions of every story

1. **Authority.** Which peer decides? What does the server validate in what clients send?
2. **Data.** What is synchronised, how often, and must it always arrive?
3. **Joining and leaving.** What does someone who joins mid-game see? What happens when someone disconnects, the server
   included?
4. **Platforms.** Is the game also released on the web? Check `export_presets.cfg`.

If an answer is missing, ask for it before writing code.

## Choosing the transport

| The game is released on | Transport |
|---|---|
| Desktop or mobile only | `ENetMultiplayerPeer` |
| The web too, with a dedicated server | `WebSocketMultiplayerPeer`: the browser is only a client |
| The web too, between players | `WebRTCMultiplayerPeer`: it needs a server to introduce the peers and, on desktop and mobile, the WebRTC extension for Godot |

Browsers give no access to raw TCP and UDP, so ENet does not work on the web. A Godot 4 project in C# cannot be exported
to the web.

The rest of the game uses `multiplayer` and does not depend on the transport: choose it in one place only. If a web
release is planned, decide before the first networking story.

## Authority

- By default the authority of every node is the server, which has ID 1. Change it with `set_multiplayer_authority(id)`, in
  the same way on every peer.
- To start with: the server decides everything that matters (damage, scoring, collected items); clients send requests.
- `is_multiplayer_authority()` says whether this peer controls the node: use it before reading input or moving.

## RPC

`@rpc` alone is the same as `@rpc("authority", "call_remote", "reliable", 0)`.

| Argument | Values |
|---|---|
| Who can call it | `"authority"`, `"any_peer"` |
| Also run locally | `"call_remote"`, `"call_local"` |
| Delivery | `"unreliable"`, `"unreliable_ordered"`, `"reliable"` |
| Channel | integer, always last |

```gdscript
# A client asks to fire; the server decides.
@rpc("any_peer", "call_local", "reliable")
func request_fire(direction: Vector3) -> void:
	if not multiplayer.is_server():
		return
	var sender := multiplayer.get_remote_sender_id()
	if sender != owner_id or not can_fire() or not direction.is_finite():
		return
	fire(direction.normalized())
```

`owner_id`, `can_fire` and `fire` belong to the game. The client calls `request_fire.rpc_id(1, direction)`.

- **Every `"any_peer"` RPC must be validated on the server:** who sends it, whether they can do it now, whether the values
  make sense.
- `@rpc` functions must be declared in the same way in the client and server scripts, even those that are not used.
- The path of the node must be the same on every peer: `add_child(node, true)` for nodes created at runtime.
- `reliable` for events (shot, death, score), `unreliable` or `unreliable_ordered` for continuous values.

## Nodes and properties

- `MultiplayerSpawner` replicates on the other peers the scenes added as direct children of `spawn_path`. Scenes must be
  registered, in the editor or with `add_spawnable_scene()`. Only the authority instantiates them.
- `MultiplayerSynchronizer` replicates the properties chosen in `replication_config`. It does not replicate object
  properties such as `Resource`.
- Synchronise the minimum state (position, health). Effects, sounds and animations derive from it.
- Always test late joining: do not assume that a late joiner receives the whole state.

## Connections

On every peer: `peer_connected(id)` and `peer_disconnected(id)`. On clients only: `connected_to_server`,
`connection_failed`, `server_disconnected`. A story that opens a connection also handles the last two cases.

## How to test it

With at least two instances, from the editor or by running this command twice, where `<godot>` is the path saved in
`~/.quest.json`:

```sh
<godot> --path .
```

Steps to always include in `## How to test it`:
1. An action of the server is visible on the client.
2. An action of the client is visible on the server.
3. A client joins mid-game and sees the right state.
4. A client closes: the others go on without errors in the console.

Locally the latency is almost zero: a successful test on one computer does not prove that the game holds up over the
internet. Say so when you report the result.
