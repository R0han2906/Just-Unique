# Deploy to Render (5 Minutes)

## Step 1: Sign Up to Render
1. Go to https://render.com
2. Click **"Get Started"**
3. Click **"Sign in with GitHub"**
4. Authorize Render to access your repositories

## Step 2: Create Web Service
1. Click **"New +"** button (top right)
2. Select **"Web Service"**
3. Find and click **"Just-Unique"** repository
4. Click **"Connect"**

## Step 3: Configure Service

Fill in these **exact** settings:

| Field | Value |
|-------|-------|
| **Name** | `just-unique` (or any name you like) |
| **Region** | Choose closest to you |
| **Branch** | `main` |
| **Root Directory** | (leave empty) |
| **Runtime** | `Node` |
| **Build Command** | `npm ci --include=dev && npx vite build` |
| **Start Command** | `node --import tsx server/index.ts` |
| **Instance Type** | **Free** |

## Step 4: Add Health Check
1. Scroll down to **"Advanced"** section
2. Click to expand it
3. Find **"Health Check Path"**
4. Enter: `/healthz`

## Step 5: Deploy!
1. Click **"Create Web Service"** button
2. Wait 3-5 minutes (first deploy takes time)
3. Watch the logs - you'll see:
   - Installing dependencies...
   - Building frontend...
   - Starting server...
   - "Just Unique is running..."

## Step 6: Get Your URL
Once deployed, you'll see:
```
https://just-unique-xxxx.onrender.com
```

**Share this URL with anyone!** 🎉

## ⚠️ Free Tier Notes
- Server sleeps after 15 minutes of inactivity
- Takes ~50 seconds to wake up on first visit
- Active games keep it awake
- Perfect for testing and playing with friends!

## 🔄 Update Your Game
Every time you push to GitHub:
```bash
git add .
git commit -m "your changes"
git push
```
Render will **automatically redeploy** (takes 2-3 minutes)

---

That's it! Your game will be live worldwide. 🌍
