# 🔄 Keep Your Game Alive 24/7 (Avoid Render Sleep)

## 😴 The Problem

**Render Free Tier** sleeps your server after **15 minutes of inactivity**. When someone visits, it takes **50+ seconds** to wake up.

**Why?** Render gives free servers limited resources to save costs.

---

## ✅ Solutions (From Best to Worst)

---

## 🥇 Solution 1: Use UptimeRobot (FREE & BEST)

**UptimeRobot** pings your server every 5 minutes to keep it awake.

### Step-by-Step Setup:

#### 1. Deploy Your Game to Render First
Get your URL: `https://just-unique-xxxx.onrender.com`

#### 2. Sign Up for UptimeRobot
- Go to: **https://uptimerobot.com**
- Click **"Sign Up Free"**
- Enter email and create password
- Verify your email

#### 3. Add a New Monitor
- Click **"+ Add New Monitor"**
- Fill in:

```
Monitor Type: HTTP(s)
Friendly Name: Just Unique Game
URL: https://just-unique-xxxx.onrender.com/healthz
Monitoring Interval: 5 minutes
```

- Click **"Create Monitor"**

#### 4. Done! ✅
- UptimeRobot will ping your server every 5 minutes
- Your server stays awake **24/7**
- Completely **FREE**
- Get email alerts if server goes down

**Limitation:** Render free tier gives you **750 hours/month**. That's about **31 days**, so you're covered!

---

## 🥈 Solution 2: Use Cron-Job.org (FREE Alternative)

Another free service similar to UptimeRobot.

### Setup:

1. Go to: **https://cron-job.org**
2. Sign up (free)
3. Create new cronjob:
   - URL: `https://just-unique-xxxx.onrender.com/healthz`
   - Interval: **Every 5 minutes**
4. Save and enable

**Works exactly like UptimeRobot!**

---

## 🥉 Solution 3: GitHub Actions (FREE, Requires GitHub)

Use GitHub to ping your server automatically.

### Setup:

I'll create the workflow file for you:

Create: `.github/workflows/keep-alive.yml`

```yaml
name: Keep Render Alive

on:
  schedule:
    # Runs every 10 minutes
    - cron: '*/10 * * * *'
  workflow_dispatch: # Manual trigger

jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Ping health endpoint
        run: |
          curl -f https://just-unique-xxxx.onrender.com/healthz || exit 0
```

**After creating this file:**
1. Push to GitHub
2. Go to your repo → **Actions** tab
3. Enable workflows if asked
4. Done! GitHub pings every 10 minutes

**Limitation:** GitHub Actions has usage limits, but this uses almost nothing.

---

## 🏅 Solution 4: Use Your Own Device (FREE, Manual)

If you have a computer that's always on (or Raspberry Pi):

### On Windows (PowerShell Script):

Create: `keep-alive.ps1`

```powershell
# Keep Just Unique Game Alive
$url = "https://just-unique-xxxx.onrender.com/healthz"

while ($true) {
    try {
        $response = Invoke-WebRequest -Uri $url -UseBasicParsing
        Write-Host "$(Get-Date) - Server is alive: $($response.StatusCode)"
    }
    catch {
        Write-Host "$(Get-Date) - Ping failed: $_"
    }
    
    # Wait 5 minutes (300 seconds)
    Start-Sleep -Seconds 300
}
```

**Run it:**
```powershell
powershell.exe -ExecutionPolicy Bypass -File keep-alive.ps1
```

### On Linux/Mac (Bash Script):

Create: `keep-alive.sh`

```bash
#!/bin/bash
# Keep Just Unique Game Alive

URL="https://just-unique-xxxx.onrender.com/healthz"

while true; do
    response=$(curl -s -o /dev/null -w "%{http_code}" $URL)
    echo "$(date) - Server status: $response"
    
    # Wait 5 minutes
    sleep 300
done
```

**Run it:**
```bash
chmod +x keep-alive.sh
./keep-alive.sh
```

**Limitation:** Requires your computer to be on 24/7.

---

## 💰 Solution 5: Upgrade Render (PAID)

**Cost:** $7/month for Render Starter plan

**Benefits:**
- ✅ Never sleeps
- ✅ Faster server
- ✅ More memory
- ✅ No 750-hour limit

**When to upgrade:**
- You have many players daily
- You need 100% uptime
- You want faster performance

---

## 🎯 My Recommendation

**Use UptimeRobot (Solution 1)** because:
- ✅ Completely free
- ✅ No setup on your end after initial config
- ✅ Email alerts if game goes down
- ✅ Shows uptime statistics
- ✅ Works 24/7 automatically
- ✅ No GitHub Actions limits
- ✅ No need for always-on computer

**Setup time:** 2 minutes
**Maintenance:** Zero

---

## 📊 Comparison Table

| Solution | Cost | Setup Time | Maintenance | Reliability |
|----------|------|------------|-------------|-------------|
| **UptimeRobot** | FREE | 2 mins | Zero | ⭐⭐⭐⭐⭐ |
| Cron-Job.org | FREE | 2 mins | Zero | ⭐⭐⭐⭐⭐ |
| GitHub Actions | FREE | 5 mins | Low | ⭐⭐⭐⭐ |
| Own Device | FREE | 10 mins | High | ⭐⭐⭐ |
| Render Paid | $7/mo | 1 min | Zero | ⭐⭐⭐⭐⭐ |

---

## ⚠️ Important Notes

### Render Free Tier Limits:
- **750 hours/month** = 31.25 days
- If you keep it alive 24/7, you use all hours
- After 750 hours, server stops until next month
- **This is MORE than enough for a full month!**

### Smart Strategy:
1. Use UptimeRobot to keep alive
2. If you run out of hours (unlikely), server sleeps for a few hours
3. Next month, it auto-restarts

### When to Upgrade:
- You have 100+ games per day
- You need guaranteed uptime
- You want faster server response
- You're making money from it

---

## 🚀 Quick Start: UptimeRobot Setup

### 5-Step Guide:

1. **Deploy to Render** → Get your URL
2. **Go to** https://uptimerobot.com → Sign up
3. **Add Monitor:**
   - Type: HTTP(s)
   - URL: `https://your-game.onrender.com/healthz`
   - Interval: 5 minutes
4. **Create Monitor** → Done!
5. **Verify:** Check after 10 mins - should show "Up"

**Total time:** 2-3 minutes
**Cost:** $0
**Maintenance:** 0

---

## 🔍 How to Check It's Working

### On UptimeRobot Dashboard:
- Monitor shows **"Up"** (green) = Working ✅
- Monitor shows **"Down"** (red) = Problem ❌
- Check **"Uptime"** percentage = Should be ~99%

### On Render Dashboard:
- Go to your service
- Check **"Events"** tab
- Should see regular health check pings
- No "Service sleeping" messages

### Manual Test:
1. Don't visit your game for 20 minutes
2. Open the game URL
3. Should load **instantly** (not 50 seconds)
4. This means keep-alive is working!

---

## 🐛 Troubleshooting

### "My UptimeRobot shows Down"
- ✅ Check Render service is running
- ✅ Verify URL is correct (`/healthz` at the end)
- ✅ Check Render logs for errors
- ✅ Try opening URL manually in browser

### "Server still sleeps after 15 minutes"
- ✅ Verify UptimeRobot monitor is "On" (not paused)
- ✅ Check interval is 5 minutes (not longer)
- ✅ Ensure you added `/healthz` to URL
- ✅ Wait 15 minutes and check again

### "Render says out of hours"
- ✅ You used 750 hours this month
- ✅ Wait until next month (auto resets)
- ✅ Or upgrade to paid plan
- ✅ Check usage in Render dashboard

---

## 💡 Pro Tips

1. **Set up alerts:**
   - UptimeRobot emails you if game goes down
   - Catch problems before players do

2. **Monitor multiple endpoints:**
   - Add another monitor for home page: `https://your-game.onrender.com/`
   - Ensures entire app is working

3. **Check uptime stats:**
   - UptimeRobot shows 7-day, 30-day, 90-day uptime
   - Share with players to show reliability

4. **Combine solutions:**
   - Use UptimeRobot + GitHub Actions
   - Double protection!

---

## 🎉 Summary

**Problem:** Render free tier sleeps after 15 minutes
**Solution:** UptimeRobot pings every 5 minutes
**Result:** Game stays awake 24/7
**Cost:** FREE
**Setup:** 2 minutes

**You're now ready for 24/7 uptime!** 🚀

---

## 📞 Need Help?

If you're stuck:
1. Check Render logs (Dashboard → Logs)
2. Verify URL works manually
3. Check UptimeRobot monitor status
4. Ensure `/healthz` returns `{"ok":true}`

Your game is now ready for prime time! 🎮
