# Storefront on the VPS

Runs as pm2 app `blueledger-storefront` (`next start -H 127.0.0.1 -p 3400`) in
`~/BLUE-LEDGER-STOREFRONT`, behind nginx. Settings live in `.env.local` (git-ignored):
`SHOP_API_URL=http://127.0.0.1:4000` and `STOREFRONT_API_KEY` (= SERVER's).

- Deploy: `bash ~/BLUE-LEDGER-STOREFRONT/deploy/deploy.sh`
- nginx: `deploy/nginx-storefront.conf` (install steps at its top) + `deploy/nginx-proxy.inc`
- HTTPS, once a domain's DNS points at the VPS (169.58.82.15, DNS only / grey cloud):
  `sudo certbot --nginx -d trylistsolutions.co.ke -d www.trylistsolutions.co.ke`
  `sudo certbot --nginx -d adia.shops.blueledgerpos.app -d trylist.shops.blueledgerpos.app`
- New shop domain: add `deploy/sites/<domain>.conf` (copy an existing one), push, pull on the VPS, then
  COPY it into nginx (never link to the repo file: certbot edits the installed copy, and deploy.sh
  resets the repo):
  `sudo cp ~/BLUE-LEDGER-STOREFRONT/deploy/sites/<domain>.conf /etc/nginx/sites-available/`
  `sudo ln -sf /etc/nginx/sites-available/<domain>.conf /etc/nginx/sites-enabled/`
  `sudo nginx -t` then `sudo systemctl reload nginx`; point its DNS at the VPS (A 169.58.82.15,
  DNS only, no AAAA records left); then `sudo certbot --nginx -d <domain> -d www.<domain>`.
