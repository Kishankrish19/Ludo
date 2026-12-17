# Ludo Skies contracts, version 1

All requests are same-origin. POST bodies must use application/json and include the browser Origin. The opaque HttpOnly SameSite=Strict skies cookie is the only identity credential. Do not pass a player ID as the acting user. A successful request returns 200 with JSON. Failures normally return an error string under the error key, with 400 for validation, 401 for missing sessions, 403 for authorization or origin failure, 404 for missing resources, and 429 for throttling. Lists of players, rooms and tournaments take a nonnegative offset and return up to 100 entries. The state and DTO definitions live in game/shared.ts, game/engine.ts and server/schemas.ts.

## HTTP

All paths below use the /api/v1 prefix except GET /health and GET /ready. Health returns uptime. Ready checks storage and any configured Redis service and returns 503 if a dependency fails.

| Method | Path | Body or query | Response |
|---|---|---|---|
| POST | /auth/guest | {} | Existing or new profile and session |
| POST | /auth/register | name, email, password of 10–128 characters | Converts current guest and sends verification |
| POST | /auth/login | email, password | Profile and rotated session |
| POST | /auth/forgot, /auth/reset | email for forgot, code and new password for reset | Generic response or new session |
| POST | /auth/verify, /auth/resend | code for verify, {} to resend | Profile or empty response |
| POST | /auth/logout, /auth/delete | {} to log out, password for registered deletion | Empty response |
| GET | /me | | Profile, clock, presence count, active settings and optional WebRTC iceServers |
| POST | /profile | name, avatar index 0–11, region, private boolean | Profile |
| GET | /players, /friends, /leaderboard | q, scope Global/Friends/Regional/Weekly, offset | Public person records |
| POST | /friends | id and op request/accept/reject/remove/block/unblock | Updated profile |
| GET | /party | | Leader, members, pending invites |
| POST | /party | op invite/accept/decline/remove with target account ID, or leave/summon | Updated party. The leader can invite members to the waiting room. |
| POST | /reports | id, text | Empty response |
| GET | /rooms | offset | Public room summaries, no password material |
| GET | /stats, /history, /achievements, /challenges | | Own statistics, recent results or progress |
| GET | /store, /inventory, /transactions | | Catalog, owned/equipped items or recent ledger |
| POST | /store | item name and optional remove boolean | Purchase if necessary and equip, or unequip |
| GET, POST | /notifications | POST {} clears | Notices or profile |
| GET | /tournaments | optional code, offset | Visible cups with rounds and points |
| POST | /tournaments | op create, name, size, time in epoch ms, visibility Public/Private/Friends, format Elimination/Points/Qualification and size 4/8/16/32/64 | Tournament ID |
| POST | /tournaments | id and op join or leave | Join once to enter, again to mark ready |
| GET | /admin | | Verified administrator only, account summaries, reports, live rooms, queue, health, recent completed matches, audit records and errors |
| POST | /admin | op ban/mute/clear/season/announcement/bonus/item/badge/mode, value string | Audited change. Use account ID for ban/mute, room code for clear. Item and mode names toggle availability. Season rolls over all ranked ratings. |

## Socket.IO

Use the default /socket.io path and websocket transport with the same cookie and Origin. The newest socket takes control of the account. Older ones receive replaced and are disconnected. All intentions are emitted as an event, an object containing requestId (a fresh UUID) plus the fields below, and an acknowledgement callback. Success returns {ok:true}. Failure returns {error:string}. The server caches recent request IDs per connection. Never resend a move after uncertainty without checking the authoritative version.

| Client event | Extra fields |
|---|---|
| room:create, room:update-settings | name, public, optional password, complete rules object from defaults(mode,count) in game/engine.ts |
| room:join | code, optional password, optional watch |
| room:select-color | color index clockwise from red |
| room:set-ready | ready boolean |
| room:add-bot, room:start, room:leave | none |
| room:remove, room:transfer, room:invite | target id |
| matchmaking:join | mode, count, optional ping in ms |
| matchmaking:cancel | none |
| game:roll-dice, game:use-power-up | game ID in game, version from room.game.version |
| game:select-token | game, version, token index 0–3, optional index into current game.options in option to spend a Chaos ability |
| game:request-state, game:reconnect, game:surrender, game:rematch-request | none |
| chat:send-message, reaction:send | text up to 240 characters |
| voice:signal | to and signal containing hello, bye, description or candidate |

The server sends game:state after connecting and on relevant changes. Its fields are now in epoch milliseconds, nullable queue, and nullable room. Room version counts room changes. Game version orders roll, selection and surrender events. The nested game includes legal token indices, die, current player index, deadline, animation lock (unlock), last resolved move and final order. A missing game means a waiting lobby. Null room and queue return the player to the dashboard. Voice peers receive voice:signal with from and signal. The browser renders authoritative state and uses the synchronized clock for countdowns. Local offline sessions are isolated and have no reward API.

## Incremental updates

The web client sets Socket.IO auth.patches to true. During a match it can receive game:delta with code, base (prior room version), room (changed top-level fields), game (changed fields of the current game), unset (removed game keys), now and queue. Only merge when the room code and base version match. Apply the game keys, remove keys in unset and use the updated room.version. Otherwise ask for game:request-state with an acknowledgement. Room changes, new games, reconnects, requests and each 25th room version send complete snapshots. The room:refresh event asks clients to fetch state following moderation. Legacy clients receive snapshots throughout. Neither format includes a room password or blocked chat messages.

Set count to an integer from 2 to 7. Team uses exactly 4. The player goal is circuit length + 4. Use game.legal for ordinary moves and game.options for selectable powers. Servers reject stale versions, inaccessible targets and out-of-turn choices. game:use-power-up spends a banked reroll.
