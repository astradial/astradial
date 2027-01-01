# SIP registration and audio troubleshooting

## Zoiper times out during registration

Check that the registrar address in Zoiper is reachable from the device running it. For a phone on the same LAN as the Docker host, enter the host’s LAN address. Check that Zoiper and Asterisk use the same SIP transport (UDP or TCP) and port 5060. Verify that the host firewall allows incoming traffic from the client on port 5060 for that transport.

## Registration succeeds, but audio is silent or one-way

Check the media address Asterisk advertises in the call’s SDP and verify that the client can reach it.

That address comes from `SIP_HOST` in `.env`. On an install without a domain, `setup.sh` fills it with the first address of the host, which can be a private or wrong one. If the client cannot reach it, set `SIP_HOST` to an address it can reach: the host’s LAN address for a phone on the same network, or the public IP address or DNS name for a remote one. Then recreate the container:

```bash
docker compose up -d api
```

Confirm that Asterisk’s configured RTP range matches the UDP ports published by Compose (10000–10100). Check that firewalls and NAT rules along the media path pass that range in both directions. Place a test call, speak at each end in turn, and confirm the other end can hear you.

## The dashboard shows “Unavailable”

On the Linux Docker host, run this command and look for your extension in the contact list.

```bash
docker compose exec api asterisk -rx 'pjsip show contacts'
```

If its contact is missing, re-register the client and run the command again. Confirm that the extension’s contact now appears. If the contact is reachable, refresh the dashboard and compare the displayed extension with the account registered in Zoiper.

## Registration repeatedly returns `401 Unauthorized`

An initial `401 Unauthorized` is the normal SIP authentication challenge. Zoiper responds by sending another registration request with authentication. If that retry also fails, verify that Zoiper’s authentication username matches the one configured for the extension. Re-enter the extension’s SIP password and confirm that Zoiper reports successful registration.

## Zoiper cannot register against a local Docker Desktop deployment on macOS

The Mac/Windows setup uses Astradial Cloud for SIP. Configure Zoiper with the cloud registrar and SIP credentials supplied for that setup. See the Mac/Windows note in [Quick start](../README.md#quick-start).
