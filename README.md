# My Health — Mobile PWA

A private, phone-friendly health dashboard that stores data locally in the browser.

## Included
- Daily calories and remaining-calorie ring
- Protein, carbohydrate, and fat tracking
- Food log by meal
- Weight history and trend chart
- BMI and goal-weight calculation
- Editable height, calorie target, and goal weight
- Daily notification preference
- Export and reset controls
- Installable Progressive Web App
- Offline asset caching

## Run locally
A PWA needs HTTP/HTTPS rather than opening `index.html` directly.

From this folder:

```bash
python3 -m http.server 8080
```

Then open:

```text
http://localhost:8080
```

## Put it online
Upload the folder to any static host:
- GitHub Pages
- Netlify
- Vercel
- Cloudflare Pages

For iPhone:
1. Open the HTTPS website in Safari.
2. Tap Share.
3. Tap **Add to Home Screen**.

For Android:
1. Open the HTTPS website in Chrome.
2. Tap the browser menu.
3. Tap **Install app** or **Add to Home screen**.

## Important reminder limitation
This first version schedules reminders in the browser while the site or installed web app is active. Mobile operating systems may suspend background web pages. Reliable background reminders require either:
- server-based web push, or
- a native mobile app, or
- a separate scheduled reminder service.

## Privacy
Food and weight data stay in this browser's local storage. Clearing browser/app data removes it. Use **Export data** regularly for backups.
