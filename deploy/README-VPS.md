# Despliegue en VPS (Ubuntu/Debian)

Guía directa para publicar **Raíz Viva** en `/opt/raiz-viva` con Node.js 22, SQLite, ffmpeg, Nginx, HTTPS y respaldos diarios.

## 1. Requisitos del sistema

```bash
sudo apt update
sudo apt install -y curl git nginx certbot python3-certbot-nginx ffmpeg sqlite3
```

Instala Node.js 22 LTS (por ejemplo vía NodeSource o `nvm`) y verifica versiones:

```bash
node -v    # v22.x
npm -v
ffmpeg -version | head -n 1
sqlite3 --version
```

## 2. Instalar la aplicación y variables de entorno

```bash
sudo mkdir -p /opt/raiz-viva /var/www/certbot
sudo chown "$USER":"$USER" /opt/raiz-viva
# Copia o clona el repositorio dentro de /opt/raiz-viva
cd /opt/raiz-viva
cp .env.example .env.local
```

Edita `/opt/raiz-viva/.env.local` y configura al menos:

```env
APP_URL=https://tu-dominio.mx
SESSION_SECRET=cadena-aleatoria-minimo-32-caracteres
INITIAL_ADMIN_EMAIL=admin@tu-dominio.mx
INITIAL_ADMIN_PASSWORD=clave-segura
DATABASE_PATH=./data/raiz-viva.db
STORAGE_DRIVER=local
STORAGE_LOCAL_DIR=./storage
MEDIA_ACCEL_PREFIX=/internal-videos
```

Genera un `SESSION_SECRET` seguro con `openssl rand -hex 32`.

## 3. Dependencias, base inicial y compilación

```bash
cd /opt/raiz-viva
npm ci
npm run seed
npm run build
sudo mkdir -p /opt/raiz-viva/data /opt/raiz-viva/storage/uploads /opt/raiz-viva/storage/videos /opt/raiz-viva/backups
sudo chown -R www-data:www-data /opt/raiz-viva
sudo chmod 600 /opt/raiz-viva/.env.local
sudo chmod +x /opt/raiz-viva/deploy/backup-sqlite.sh
```

> Nginx (que corre como `www-data` en Ubuntu/Debian) necesita leer `/opt/raiz-viva/storage/videos/` para servir los archivos mediante `X-Accel-Redirect`.

## 4. Servicio systemd

```bash
sudo cp /opt/raiz-viva/deploy/raiz-viva.service /etc/systemd/system/raiz-viva.service
sudo systemctl daemon-reload
sudo systemctl enable --now raiz-viva
sudo systemctl status raiz-viva
```

Revisa logs cuando sea necesario:

```bash
sudo journalctl -u raiz-viva -f
```

## 5. Nginx y HTTPS con Certbot

1. Copia la configuración y reemplaza `tu-dominio.mx` por tu dominio real:

```bash
sudo cp /opt/raiz-viva/deploy/nginx.conf /etc/nginx/sites-available/raiz-viva
sudo nano /etc/nginx/sites-available/raiz-viva
sudo ln -s /etc/nginx/sites-available/raiz-viva /etc/nginx/sites-enabled/raiz-viva
```

2. Emite el certificado TLS con Certbot (si aún no existen los archivos en `/etc/letsencrypt/live/tu-dominio.mx/`, comenta temporalmente el bloque `443`, recarga Nginx, ejecuta Certbot y luego reactívalo):

```bash
sudo certbot certonly --webroot -w /var/www/certbot -d tu-dominio.mx -d www.tu-dominio.mx
sudo nginx -t
sudo systemctl reload nginx
```

Verifica que `MEDIA_ACCEL_PREFIX=/internal-videos` esté activo en `.env.local` y que `/internal-videos/` tenga `internal;` en Nginx.

## 6. Cron de respaldos y cola de notificaciones

Agrega ambos trabajos en el crontab de `www-data` (o `root` ajustando rutas):

```bash
sudo crontab -u www-data -e
```

```cron
# Respaldo diario consistente (SQLite .backup + tar de storage/, retención 14 días)
15 3 * * * /opt/raiz-viva/deploy/backup-sqlite.sh >> /opt/raiz-viva/backups/backup.log 2>&1

# Procesador de cola de recordatorios y correos
*/5 * * * * cd /opt/raiz-viva && /usr/bin/npm run notifications >> /opt/raiz-viva/backups/notifications.log 2>&1
```

## 7. Verificación rápida

- `https://tu-dominio.mx/sitemap.xml` incluye `/cursos` y los cursos publicados, y **no** incluye `/aula`, borradores ni la ruta privada de Acceso Directo.
- Un acceso directo a `https://tu-dominio.mx/internal-videos/archivo.mp4` responde `404`.
- La reproducción de un video autorizado desde `/cursos` o `/aula` responde con `Accept-Ranges: bytes` y permite adelantar/retroceder.
- Ejecutar manualmente `sudo -u www-data /opt/raiz-viva/deploy/backup-sqlite.sh` genera un `.db` y un `.tar.gz` en `/opt/raiz-viva/backups/`.
