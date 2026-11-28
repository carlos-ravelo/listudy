# Product interface

- Keep implementation details out of the user interface. Do not add notices explaining storage locations, internal synchronization mechanisms, or technical architecture.
- Add interface text only when it helps the user perform an action or understand a relevant outcome. Do not add unsolicited technical explanations or informational filler.
- Keep technical diagnostics in logs or developer documentation. Show concise, actionable failure messages when users need them to recover.

# Repository language

- Write code identifiers, comments, commit messages, and developer documentation in English, regardless of the conversation language.
- Keep localized product text and translation resources in their intended language.

# Local production server

- `chess.carlos-ravelo.nl` is served by the systemd unit `listudy` in `MIX_ENV=prod` (drop-in `/etc/systemd/system/listudy.service.d/production.conf`). Environment and secrets live in the git-ignored `scripts/prod/env.sh`; never commit or print it.
- Code, template, translation and asset changes are not live-reloaded. Run `./scripts/prod/deploy.sh` to compile, build assets, digest, migrate and restart.
- For live-reload development, stop the unit first (`sudo systemctl stop listudy`) and run `mix phx.server`; both use the same Mnesia directory, so never run them at the same time. Start the unit again afterwards.
- PostgreSQL is the `listudy-db` container, bound to `127.0.0.1:5432` with `--restart unless-stopped`.
