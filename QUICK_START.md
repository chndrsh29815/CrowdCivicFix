# CrowdCivicFix MVP - Quick Start (5 Minutes)

## TL;DR - Just Get It Running

### Terminal 1: Backend
```bash
cd backend
npm install
npm run migrate
npm run dev
```

### Terminal 2: Frontend
```bash
cd frontend
npm install
npm run dev
```

### Open Browser
```
http://localhost:3000
```

---

## What Happens Next

1. **Login**: Phone number (9876543210), name, role (leader/worker), city (Pune only)
2. **Create Job**: Only if role = "leader"
3. **Fund Job**: Anyone can contribute
4. **Work Job**: Workers can apply
5. **Approve**: Admin only (you)

---

## Default Admin Account

**Already created in migration, but manually verify:**

```sql
-- In psql:
INSERT INTO users 
  (id, phone_number, name, role, city, is_active) 
VALUES 
  (gen_random_uuid(), '9999999999', 'Founder Admin', 'admin', 'Pune', true);
```

Login: Phone 9999999999
Access: http://localhost:3000/admin/dashboard

---

## One Test Job Walk-Through

**5 minutes total**

### Step 1: Create Job (As Leader)
- Login: 9876543210 / "John Leader" / leader / Pune
- Click "+ Create New Job"
- Title: "Fix Pothole"
- Amount: ₹500 (cheap for testing)
- Create

### Step 2: Get 3 Contributors (Anti-Fraud)
- Incognito window 1: Login with 9111111111 → Contribute ₹200
- Incognito window 2: Login with 9222222222 → Contribute ₹200
- Incognito window 3: Login with 9333333333 → Contribute ₹100
- Now: 3 contributors ✓, ₹500 funded ✓

### Step 3: Apply As Worker
- Incognito window 4: Login with 9444444444 / role="worker"
- Click "Apply to Work"

### Step 4: Admin Approval
- Login as admin: 9999999999
- Go to /admin/dashboard
- Click on job in queue
- Review all info
- Click "Approve & Release"
- Workers get paid, auto-refunded if under-funded

**Done!** You've completed one full MVP job cycle.

---

## Key Files to Know

| File | Purpose |
|------|---------|
| `backend/.env.example` | Copy to `.env`, fill in DB password |
| `backend/src/database/migrate.js` | Creates entire DB schema |
| `backend/src/routes/jobs.js` | Job creation, contributions |
| `backend/src/routes/admin.js` | Your verification dashboard |
| `frontend/lib/api.js` | All API calls from frontend |
| `frontend/pages/admin/dashboard.js` | Your review interface |
| `FRAUD_CONTROLS.md` | How fraud controls work |
| `LEGAL_TERMS.md` | T&Cs for users |

---

## Your Job As Founder (First 30 Jobs)

```
Every day:
1. Check /admin/dashboard
2. Review pending jobs
3. Approve or flag
4. Take notes on disputes

Every week:
1. Check fraud alerts
2. Review 5-10 completed jobs
3. Track KPIs:
   - Disputes: target <5%
   - Fraud attempts: <2%
   - Refunds: <10%
   - Photo quality: >90%
```

---

## When It Works, You'll See

✅ Job created in DB
✅ Contributors tracked
✅ Workers assigned
✅ Photos timestamped
✅ 24-hour hold enforced
✅ Manual approval flow working
✅ Auto-refunds if under-funded
✅ Compliance logs recording everything

---

## Immediate Next Steps After Testing

1. **Invite testers**: 5 leaders, 10 workers, 50 potential contributors
2. **Run for 20-30 jobs**: Collect real data
3. **Review disputes**: Learn what goes wrong in real world
4. **Iterate fraud controls**: Tighten based on what you see
5. **Document learnings**: Write case studies
6. **Then decide**: Scale to more cities? Or pivot?

---

## If Something Breaks

### Backend won't start
```bash
# Check PostgreSQL
psql -U postgres -c "SELECT 1;"

# Check .env
cat backend/.env

# Check migrations ran
psql crowdcivicfix -c "\dt"  # Should show many tables
```

### Frontend won't load
```bash
# Check backend is running
curl http://localhost:5000/api/health

# Check .env.local
cat frontend/.env.local
# Should have: NEXT_PUBLIC_API_URL=http://localhost:5000
```

### Can't login
```bash
# Check user exists
psql crowdcivicfix -c "SELECT * FROM users LIMIT 5;"

# Check token generation
# Look at browser Network tab, see token in response
```

---

## Remember

- **Phone = username** (9876543210, not registered emails)
- **Pune = only city** in MVP (no Bangalore, Delhi, etc. yet)
- **₹500 max** per job
- **3 contributors min** for payment
- **You personally approve** every release (no auto-pay in MVP)

---

**Ready? Start backend + frontend and go to http://localhost:3000!**

Questions? Check `README.md` for full details.
