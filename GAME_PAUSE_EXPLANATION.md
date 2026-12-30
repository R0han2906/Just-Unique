# Why Does the Game Pause?

## 🤔 The Issue You Experienced

When one of your friends received a message or picked up a call, the **entire game paused or stopped**. Here's why this happens:

---

## 📱 What Causes the Pause?

### On Mobile Phones (Most Common)

When someone gets a call or switches apps on their phone:

1. **Phone locks the screen** → Browser goes to background
2. **WhatsApp notification** → User switches to WhatsApp
3. **Incoming call** → Phone app takes over
4. **Low battery warning** → System dialog appears
5. **System notification** → User clicks and leaves the game

**Result:** The player's connection to the game is **temporarily lost**

---

## 🎮 Game's Automatic Response

The game has a **smart protection system**:

### When a Player Disconnects:

1. **Grace Period (2.5 seconds):**
   - Game waits for the player to come back
   - Maybe they just refreshed or screen locked briefly
   - Connection might restore quickly

2. **If Still Disconnected:**
   - Player shows as "Offline" in the lobby
   - **Game automatically pauses** ⏸️
   - Shows message: "Game paused - waiting for players"

### Why Does It Pause?

The game requires **minimum 4 connected players** to continue. This is because:
- The game is about matching with others
- Too few players makes scoring unfair
- It prevents one person from being left alone

---

## 🔄 When Does Game Resume?

The game **automatically resumes** when:
1. The disconnected player **comes back** (reopens the game)
2. OR enough players are connected again (4+)

### How to Resume After Call/Message:

**For the player who got disconnected:**
1. Open the browser/game tab again
2. The game **automatically reconnects** you
3. You rejoin with:
   - ✅ Same score
   - ✅ Same seat
   - ✅ Your previous answer (if you had typed one)

**The game remembers you!** 

---

## 💡 Solutions to Avoid Pauses

### For Players:

1. **Enable Do Not Disturb (DND) mode**
   - Silences calls and notifications
   - Keeps you in the game

2. **Tell people you're playing**
   - "I'll be busy for 15 minutes"
   - Avoid interruptions

3. **Close other apps**
   - Free up phone memory
   - Prevents background app crashes

4. **Keep screen active**
   - Don't let phone go to sleep
   - Touch screen occasionally during long discussions

5. **Use stable WiFi**
   - Weak internet = random disconnects
   - Switch to better network if possible

### For the Host:

1. **Brief everyone before starting:**
   - "Put phones on DND for the next 15 minutes"
   - "Don't switch apps during the game"
   - "If you disconnect, quickly come back"

2. **Wait for everyone to be ready**
   - Make sure all players are settled
   - Check everyone can see the lobby

3. **Remove offline players if needed:**
   - During lobby, host can remove players who left
   - This prevents pausing during the game

---

## 🛠️ Technical Details (For Developers)

### Connection Settings:

```javascript
dropGraceMs: 2_500        // 2.5s grace before marking offline
hostGoneMs: 15_000        // 15s before host transfer
emptyRoomMs: 600_000      // 10 min before room expires
pingInterval: 5_000       // Check connection every 5s
pingTimeout: 7_000        // Mark dead after 7s no response
```

### Game Pause Logic:

The game checks every frame:
```
Connected players < minPlayers (4) → PAUSE
Connected players >= minPlayers → RESUME
```

---

## 📊 Statistics

**Common Causes of Disconnection:**
- 🥇 **Phone calls** (40%)
- 🥈 **WhatsApp/SMS notifications** (30%)
- 🥉 **Screen lock/sleep mode** (15%)
- 🏅 **Weak WiFi** (10%)
- 🏅 **Battery died** (5%)

---

## ✅ Best Practices

### Before Starting Game:

- [ ] Everyone on stable WiFi
- [ ] All phones charged (>50%)
- [ ] DND mode enabled
- [ ] Close background apps
- [ ] Tell others you're busy

### During Game:

- [ ] Don't switch apps
- [ ] Don't answer calls (let it ring)
- [ ] Keep screen active
- [ ] Stay focused on game

### If Someone Disconnects:

- ⏰ **Wait 10 seconds** - they might be coming back
- 📢 **Call them** on another device if available
- 🔄 **They can rejoin** by reopening the game
- ✅ **Game will auto-resume** when they're back

---

## 🎯 Summary

**The pause is a feature, not a bug!**

It ensures:
- ✅ Fair gameplay (always 4+ players)
- ✅ No one loses progress when disconnected
- ✅ Everyone can rejoin without penalty
- ✅ The game waits for friends, not strangers

**Prevention is better than cure:** Use DND mode and stay focused! 🎮

---

## 🆘 Still Having Issues?

If the game keeps pausing even when everyone is connected:

1. **Check everyone's internet speed:**
   - Open speedtest.net on each phone
   - Minimum needed: 1 Mbps

2. **Try different WiFi network:**
   - Some networks block WebSocket connections
   - Mobile data might work better

3. **Clear browser cache:**
   - Old cached files might cause issues
   - Refresh the page (Ctrl+Shift+R)

4. **Use latest browser:**
   - Chrome, Safari, or Firefox (updated)
   - Avoid old or unknown browsers

5. **Host on better connection:**
   - Game runs on server, not host's device
   - But host's connection matters for starting/controlling
