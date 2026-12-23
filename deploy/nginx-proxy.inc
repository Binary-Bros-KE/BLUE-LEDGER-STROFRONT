# Shared by every storefront server block (deploy/nginx-storefront.conf).
client_max_body_size 5m;

location / {
    proxy_pass http://127.0.0.1:3400;
    proxy_http_version 1.1;
    # The storefront picks the shop from the host, and rate-limits per shopper by X-Real-IP.
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 60s;
}
