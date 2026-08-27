# RideTrace production deployment

This deployment runs the API and PostgreSQL/PostGIS on one host. PostgreSQL is restricted to the Docker network; the API binds only to `127.0.0.1:3101`. An existing host Nginx publishes it over HTTPS.

## Prerequisites

1. Create an `A` record for `ride.teamspeakk.xyz` pointing at the ECS public IP.
2. In the ECS security group and host firewall, allow TCP 80 and 443. Restrict SSH 22 to the operator's IP where possible.
3. Install Docker Engine, the Docker Compose plugin, Nginx, and Certbot.
4. Clone this repository onto the server and copy `.env.production.example` to `.env` in this folder.
5. Set unique, random `POSTGRES_PASSWORD` and `JWT_SECRET`, and set the production WeChat credentials.

## Start

Run from the repository root:

```bash
docker compose --env-file deploy/.env -f deploy/docker-compose.production.yml up -d --build
docker compose --env-file deploy/.env -f deploy/docker-compose.production.yml ps
curl -fsS https://ride.teamspeakk.xyz/health
```

For a host that already uses Nginx, first install `nginx/ride-trace.http.conf`, reload Nginx, request the certificate, then replace it with `nginx/ride-trace.https.conf` and reload. This keeps the API private while Nginx terminates HTTPS:

```bash
sudo cp deploy/nginx/ride-trace.http.conf /etc/nginx/conf.d/ride-trace.conf
sudo nginx -t && sudo systemctl reload nginx
sudo certbot certonly --webroot -w /usr/share/nginx/html -d ride.teamspeakk.xyz
sudo cp deploy/nginx/ride-trace.https.conf /etc/nginx/conf.d/ride-trace.conf
sudo nginx -t && sudo systemctl reload nginx
```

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
