# RideTrace production deployment

This deployment runs the API, PostgreSQL/PostGIS, and Caddy on one host. Only ports 80 and 443 are public. PostgreSQL is restricted to the Docker network and has no host port mapping.

## Prerequisites

1. Create an `A` record for `ride.teamspeakk.xyz` pointing at the ECS public IP.
2. In the ECS security group and host firewall, allow TCP 80 and 443. Restrict SSH 22 to the operator's IP where possible.
3. Install Docker Engine and the Docker Compose plugin.
4. Clone this repository onto the server and copy `.env.production.example` to `.env` in this folder.
5. Set unique, random `POSTGRES_PASSWORD` and `JWT_SECRET`, and set the production WeChat credentials.

## Start

Run from the repository root:

```bash
docker compose --env-file deploy/.env -f deploy/docker-compose.production.yml up -d --build
docker compose --env-file deploy/.env -f deploy/docker-compose.production.yml ps
curl -fsS https://ride.teamspeakk.xyz/health
```

Caddy obtains and renews the HTTPS certificate automatically once DNS points to the server and ports 80/443 are reachable.

## Backup

Back up the database before each update and daily thereafter:

```bash
docker compose --env-file deploy/.env -f deploy/docker-compose.production.yml exec -T db \
  pg_dump -U ridetrace ridetrace | gzip > ridetrace-$(date +%F).sql.gz
```

Copy backups off the server, for example to Alibaba Cloud OSS. Test restoration before relying on a backup.

## Updates

```bash
git pull --ff-only
docker compose --env-file deploy/.env -f deploy/docker-compose.production.yml up -d --build
```

Do not use `docker compose down -v`: it deletes named volumes and would erase the database and uploaded files.
