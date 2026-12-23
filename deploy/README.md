# Storefront on the VPS

Runs as pm2 app `blueledger-storefront` (`next start -H 127.0.0.1 -p 3400`) in
`~/BLUE-LEDGER-STOREFRONT`, behind nginx. Settings live in `.env.local` (git-ignored):
`SHOP_API_URL=http://127.0.0.1:4000` and `STOREFRONT_API_KEY` (= SERVER's).

- Deploy: `bash ~/BLUE-LEDGER-STOREFRONT/deploy/deploy.sh`
- nginx: `deploy/nginx-storefront.conf` (install steps at its top) + `deploy/nginx-proxy.inc`
- HTTPS, once a domain's DNS points at the VPS (169.58.82.15, DNS only / grey cloud):
  `sudo certbot --nginx -d trylistsolutions.co.ke -d www.trylistsolutions.co.ke`
  `sudo certbot --nginx -d adia.shops.blueledgerpos.app -d trylist.shops.blueledgerpos.app`
- New shop: add its domain to a `server_name` in the installed nginx file, reload nginx, point its
  DNS at the VPS, then run certbot for it.
