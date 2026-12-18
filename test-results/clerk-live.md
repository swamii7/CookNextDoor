# Clerk live checks

Run: Tue Dec 15 05:59:57 AM UTC 2026

## 1. curl -sI https://app.cooknextdoor.ai/
```
HTTP/2 200 
content-type: text/html; charset=utf-8
server: Google Frontend
curl exit=0
*   subject: CN=app.cooknextdoor.ai
*   issuer: C=US; O=Let's Encrypt; CN=YE2
```
## 2. Main JS bundle keys
```
script tags: src="/assets/index-Bma00ud9.js"
bundle: https://app.cooknextdoor.ai/assets/index-Bma00ud9.js bytes=903077
contains pk_live_Y2xlcmsuY29va25leHRkb29yLmFp: 0
all pk_ keys found:
pk_live_Y2xlcmsud3d3LmNvb2tuZXh0ZG9vci5haSQ
```
## 3. /sign-in status
```
200
```
## 4. API health
```
{"status":"ok"}
HTTP 200
```
## 5. clerk.cooknextdoor.ai/v1/environment
```
HTTP 200
email_address enabled: True
password enabled: True
phone_number enabled: False
username enabled: False
first_factors: ['email_code', 'password', 'reset_password_email_code', 'ticket']
social enabled: []
environment: production
```
## 6. DNS (dns.google)
```
app.cooknextdoor.ai CNAME: Status 0 []
clerk.cooknextdoor.ai CNAME: Status 0 ['frontend-api.clerk.services.']
accounts.cooknextdoor.ai CNAME: Status 0 ['accounts.clerk.services.']
clkmail.cooknextdoor.ai CNAME: Status 3 []
clk._domainkey.cooknextdoor.ai CNAME: Status 3 []
clk2._domainkey.cooknextdoor.ai CNAME: Status 3 []
```
