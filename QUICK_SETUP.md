# 🚀 Quick Setup to Keep Server Alive

## Problem
Your Render server sleeps after 15 minutes → Takes 50+ seconds to wake up 😴

## Solution (Choose ONE)

---

## ✅ RECOMMENDED: UptimeRobot (2 Minutes Setup)

### Steps:
1. **Deploy your game to Render first** (get your URL)
2. **Go to:** https://uptimerobot.com
3. **Sign up** (free)
4. **Add New Monitor:**
   - Monitor Type: `HTTP(s)`
   - Friendly Name: `Just Unique Game`
   - URL: `https://YOUR-APP-NAME.onrender.com/healthz`
   - Monitoring Interval: `5 minutes`
5. **Click "Create Monitor"**

### Done! 🎉
- Server stays awake 24/7
- Zero maintenance
- Completely free
- Get email alerts if server goes down

---

## 🔄 ALTERNATIVE: GitHub Actions (Already Included!)

I've already created the workflow file for you: `.github/workflows/keep-alive.yml`

### Steps:
1. **Push this code to GitHub** (see below)
2. **Edit the workflow file:**
   - Open `.github/workflows/keep-alive.yml`
   - Find line: `RENDER_URL="https://just-unique.onrender.com/healthz"`
   - Replace `just-unique` with YOUR actual Render app name
3. **Push again**
4. **Go to your GitHub repo → Actions tab**
5. **Enable workflows if prompted**

### Done! 🎉
- GitHub pings your server every 10 minutes
- Completely free
- Automatic

---

## 📤 Push to GitHub

```bash
cd "d:\coding\ship it\Just Unique"
git add .
git commit -m "Add keep-alive solutions"
git push
```

---

## 🎯 Which Should You Use?

**Use UptimeRobot if:**
- You want zero maintenance ✅
- You want email alerts ✅
- You want uptime statistics ✅
- **This is the easiest!**

**Use GitHub Actions if:**
- You prefer everything in one place
- You're comfortable with Git
- You don't want external services

**Use Both if:**
- You want maximum reliability! 💪

---

## ✔️ How to Verify It's Working

### After 15 minutes:
1. Don't visit your game
2. Wait 20 minutes
3. Open your game URL
4. If it loads **instantly** (not 50 seconds) → Working! ✅

### Check UptimeRobot Dashboard:
- Monitor shows **"Up" (green)** → Working! ✅
- Shows **"Down" (red)** → Check URL and Render status

---

## 🆘 Troubleshooting

**Server still sleeps?**
- Verify monitor is enabled (not paused)
- Check URL has `/healthz` at the end
- Ensure Render service is running

**UptimeRobot shows "Down"?**
- Check Render dashboard (is service running?)
- Try opening URL manually in browser
- Verify URL is correct

---

## 💡 Remember

- **Render free tier:** 750 hours/month = More than a full month!
- **Keep-alive uses:** ~1 hour per day monitoring
- **You're covered for the entire month!** ✅

**Now setup UptimeRobot and forget about cold starts! 🎉**
