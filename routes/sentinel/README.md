# Sentinel — deploy notes

## nginx: WebSocket upgrade for `/ws/`

The Sentinel relay (`services/sentinel/relay.js`) handles HTTP upgrades on
`/ws/live-worker`, `/ws/live-client/:sid` and `/ws/live-camera/:sid`.
nginx must pass the `Upgrade` handshake through and keep long-lived
sockets open. Add this `location` block to the
`api.siddharthfulia.com` server block (alongside the existing
`location /` → `proxy_pass http://127.0.0.1:4001`):

```nginx
location /ws/ {
    proxy_pass http://127.0.0.1:4001;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 1h;
    proxy_send_timeout 1h;
    proxy_buffering off;
}
```

Then `sudo nginx -t && sudo systemctl reload nginx`.

## Environment variables

| Var | Purpose |
|---|---|
| `SENTINEL_WS_TOKEN` | shared secret for the GPU worker's relay connection — the worker dials `wss://api.siddharthfulia.com/ws/live-worker?token=<SENTINEL_WS_TOKEN>`. Any long random string (`openssl rand -hex 32`). Unset ⇒ worker connections are rejected. |
| `GPU_WORKER_TOKEN` | already used for RunPod callbacks; also doubles as the HMAC secret for `PATCH /api/sentinel/worker/sessions/:id` (`x-timestamp` + `x-signature = hex(HMAC-SHA256("<sessionId>:<x-timestamp>", GPU_WORKER_TOKEN))`, ±5 min window). |
| `CLOUDINARY_*` | reused — recording assets are destroyed by public_id on DELETE. |

## Related docs

- Contract: `E:\Siddharth\portfolio\sentinel\CONTRACT.md`
- Tables: `db/schema/sentinel.md`
- Cleanup: `crons/sentinelSweeper.js` (hourly, 24 h temp files + stuck sessions)
