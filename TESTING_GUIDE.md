# CrowdCivicFix MVP - Deployment & Testing Guide

## 🚀 Local Testing Checklist

### Phase 1: Backend Setup (10 minutes)

```bash
# 1. Navigate to backend
cd backend

# 2. Install dependencies
npm install

# 3. Create .env file
cp .env.example .env
# Edit .env - set database password, JWT secret, etc.

# 4. Create PostgreSQL database
createdb crowdcivicfix

# 5. Run migrations
npm run migrate

# 6. Start backend
npm run dev
# Expected: "CrowdCivicFix Backend running on port 5000"
```

### Phase 2: Frontend Setup (5 minutes)

```bash
# 1. Open new terminal, navigate to frontend
cd frontend

# 2. Install dependencies
npm install

# 3. Start frontend dev server
npm run dev
# Expected: "ready - started server on 0.0.0.0:3000"
```

### Phase 3: Test Basic Flows (30 minutes)

#### Test 1: Phone-Based Login
- Go to http://localhost:3000
- Should redirect to /login
- Enter phone: 9876543210, name: "Test Leader", role: "leader", city: "Pune"
- Click "Sign In"
- Should appear on /dashboard

#### Test 2: Create Job
- On dashboard, click "+ Create New Job"
- Fill:
  - Title: "Pothole Repair on Main St"
  - Description: "Fix damaged pothole"
  - Target Amount: 500
  - Category: "repair"
- Click "Create Job"
- Should see job in list

#### Test 3: View Job Details
- Click on created job
- Should show:
  - Job title, description
  - Funding progress bar
  - Contribution form
  - Workers list (empty)

#### Test 4: Contribute to Job
- On job detail page, enter amount: "100"
- Click "Contribute"
- Should show "Contribution recorded!"
- Funding bar should update

#### Test 4b: Multiple Contributions (Fraud Test)
- Open new incognito window (different device simulation)
- Login with different phone: 9876543211
- Go to same job
- Contribute ₹100
- Repeat twice more with phones ending in ...211, ...212
- Now have 3+ contributors ✓ (fraud control passed)

#### Test 5: Apply as Worker
- New incognito window
- Login with phone: 9876543220, role: "worker"
- Find the job you created
- Click "Apply to Work"
- Should show "Applied as worker!"
- Go back to job, should see self in workers list

#### Test 6: Upload Photos (Worker)
- As worker, go to job detail page
- Look for "Apply to Work" → should be "Viewing Applied Job"
- No photo upload UI in MVP yet (can add via API call)

#### Test 7: Admin Verification Dashboard
- Create admin user manually in DB:
```sql
INSERT INTO users (phone_number, name, role, city, is_active)
VALUES ('9999999999', 'Admin User', 'admin', 'Pune', true);
```
- Login with: 9999999999, name: "Admin User"
- Go to http://localhost:3000/admin/dashboard
- Should see verification queue with your test job
- Click on job
- Should see all contributors and workers
- Review and click "Approve & Release"

#### Test 8: Verify Fraud Alerts
- Check admin dashboard
- Should show fraud alerts section if multiple devices detected
- Verify device ID logic is working

---

## 🧪 Automated Testing (Optional)

### API Testing with cURL

```bash
# 1. Register user
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "phone_number": "9876543210",
    "name": "Test User",
    "role": "leader",
    "city": "Pune"
  }'

# Copy token from response
TOKEN="your_token_here"

# 2. Create job
curl -X POST http://localhost:5000/api/jobs \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Pothole Repair",
    "description": "Fix pothole on Main St",
    "city": "Pune",
    "target_amount": 50000,
    "job_category": "repair",
    "estimated_workers": 5
  }'

# Copy job_id from response
JOB_ID="your_job_id"

# 3. Contribute to job
curl -X POST http://localhost:5000/api/jobs/$JOB_ID/contribute \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount": "100.00"}'

# 4. Get job details
curl -X GET http://localhost:5000/api/jobs/$JOB_ID \
  -H "Authorization: Bearer $TOKEN"

# 5. Get public ledger
curl -X GET http://localhost:5000/api/contributors/ledger/$JOB_ID
```

---

## 📊 Testing Fraud Controls

### Simulate Same-Device Multiple Contributions
```javascript
// Run in browser console while viewing job page
const makeContribution = async (amount) => {
  const token = localStorage.getItem('token');
  const jobId = window.location.pathname.split('/')[2];
  
  const response = await fetch('http://localhost:5000/api/jobs/${jobId}/contribute', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ amount })
  });
  
  return response.json();
};

// Try to contribute multiple times
await makeContribution(100);
await makeContribution(100);  // Should probably flag as suspicious
await makeContribution(100);  // Definitely suspicious
```

### Check Device ID Detection
```sql
-- In PostgreSQL, check contributors table
SELECT device_id, COUNT(*) as count, ARRAY_AGG(job_id) as jobs
FROM contributors
GROUP BY device_id
HAVING COUNT(*) > 1
ORDER BY count DESC;
```

### Check Geolocation Validation
The frontend should capture geo on photo upload. Verify in DB:
```sql
SELECT * FROM job_workers 
WHERE photo_geo_lat IS NOT NULL 
  AND photo_geo_lon IS NOT NULL
LIMIT 5;
```

---

## 🔍 Database Inspection

### Connect to PostgreSQL
```bash
psql -U postgres -d crowdcivicfix
```

### Useful Queries for Testing

```sql
-- See all jobs
SELECT id, title, status, target_amount, current_amount 
FROM jobs ORDER BY created_at DESC;

-- See all contributors for a job
SELECT u.name, c.amount, c.device_id, c.created_at
FROM contributors c
JOIN users u ON c.user_id = u.id
WHERE c.job_id = 'job_id_here'
ORDER BY c.created_at DESC;

-- See all workers applied to a job
SELECT u.name, jw.status, jw.payout_amount, jw.is_verified
FROM job_workers jw
JOIN users u ON jw.worker_id = u.id
WHERE jw.job_id = 'job_id_here';

-- See admin verification queue
SELECT j.id, j.title, j.status, 
  (SELECT COUNT(*) FROM contributors WHERE job_id = j.id) as contributors,
  (SELECT COUNT(*) FROM job_workers WHERE job_id = j.id) as workers
FROM jobs j
WHERE j.status IN ('hold', 'completed')
ORDER BY j.updated_at ASC;

-- See potential fraud (same device)
SELECT device_id, COUNT(*) as count, STRING_AGG(job_id::text, ', ') as job_ids
FROM contributors
WHERE created_at > NOW() - INTERVAL '24 hours'
GROUP BY device_id
HAVING COUNT(*) > 2;
```

---

## 🚀 Production Deployment (Post-MVP)

### Environment Variables for Production

```bash
# Backend
NODE_ENV=production
PORT=5000
DB_HOST=prod.db.example.com
DB_PORT=5432
DB_NAME=crowdcivicfix_prod
DB_USER=prod_user
DB_PASSWORD=strong_password_here
JWT_SECRET=very_long_random_string_min_32_chars
ADMIN_EMAIL=admin@crowdcivicfix.com
APP_URL=https://app.crowdcivicfix.com
API_URL=https://api.crowdcivicfix.com

# Optional: AWS S3 for images
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_S3_BUCKET=crowdcivicfix-prod
AWS_REGION=ap-south-1
```

### Front-end Build & Deploy

```bash
cd frontend
npm run build
npm start

# Or deploy to Vercel
vercel deploy --prod
```

### Backend Deployment Options

**Option 1: Heroku**
```bash
heroku create crowdcivicfix
git push heroku main
heroku addons:create heroku-postgresql:standard-0
```

**Option 2: DigitalOcean App Platform**
- Connect GitHub repo
- Set environment variables
- Auto-deploy on push

**Option 3: AWS EC2**
```bash
# On server:
git clone repo
cd backend
npm install
npm start  # Use PM2 for auto-restart
```

### Database Backup (Critical!)

```bash
# Automated daily backup
pg_dump -U postgres crowdcivicfix_prod > backup_$(date +%Y%m%d).sql

# Restore from backup
psql -U postgres crowdcivicfix_prod < backup_2026021401.sql
```

---

## ✅ Pre-Launch Checklist

- [ ] Database migrations run without errors
- [ ] Admin user created
- [ ] Backend health check works (`/api/health`)
- [ ] Frontend loads without console errors
- [ ] Login flow works (tested with 3+ users)
- [ ] Job creation works (tested with leader role)
- [ ] Contributions tracked (verified in DB)
- [ ] Worker application works
- [ ] Admin dashboard accessible
- [ ] Fraud alerts showing up
- [ ] Payment history shows contributions
- [ ] Refund logic tested (manual query)
- [ ] Compliance logs recording actions
- [ ] All environment variables set correctly
- [ ] SSL certificate ready (production)
- [ ] Database backups configured
- [ ] Error logging set up (Sentry or similar)

---

## 🐛 Debugging Common Issues

### Problem: "Cannot connect to database"
```bash
# Check PostgreSQL is running
psql -U postgres -c "SELECT version();"

# Verify .env has correct credentials
cat backend/.env | grep DB_

# Try connecting directly
psql -h localhost -U postgres -d crowdcivicfix
```

### Problem: "Token expired"
- Default JWT expiration: 7 days
- Change via `JWT_EXPIRE` in .env
- Users need to re-login after expiry

### Problem: "CORS errors in frontend"
- Check `backend/src/server.js` has `cors()` enabled
- Verify `NEXT_PUBLIC_API_URL` points to correct backend
- Add debug log to see actual request URL

### Problem: "Photos not saving"
- In MVP, photos are base64-encoded strings
- Check photo size < 50MB (multer limit)
- For production, migrate to AWS S3

### Problem: "Admin dashboard blank"
- Verify user role is 'admin' in DB:
```sql
SELECT * FROM users WHERE role = 'admin';
```
- Check browser console for API errors
- Verify token is being sent in Authorization header

---

## 📝 Testing Spreadsheet Template

Create a Google Sheet to track:

| Test Case | Result | Date | Notes |
|-----------|---------|------|-------|
| User registration (4 users) | ✓ PASS | 2/14 | All roles tested |
| Job creation | ✓ PASS | 2/14 | Max ₹10k enforced |
| 3+ contributions | ✓ PASS | 2/14 | Fraud control working |
| Worker photo upload | ⚠️ TODO | | Needs geo-tag |
| Admin approval flow | ✓ PASS | 2/14 | Manual release works |
| Refund processing | ⚠️ TODO | | Need incomplete job |
| Fraud alert (same device) | ✓ PASS | 2/14 | Detected 3 contrib |
| Monthly payout limit | ⚠️ TODO | | Need ₹50k test |
| Database backup | ⚠️ TODO | | Automate this |
| Production secrets | ⚠️ TODO | | Use env file |

---

## 🎯 Success Criteria

MVP is ready to launch when:
1. **All core flows** working (create job → contribute → release → refund)
2. **Fraud controls active** (device ID, geolocation, timestamp checks)
3. **Admin manual review** working (you can approve jobs)
4. **Data integrity** verified (40+ jobs without data loss)
5. **Error handling** in place (no 500s on normal flows)
6. **Database backups** automated
7. **Founder comfortable** reviewing 20-30 jobs manually

---

**Status**: Ready for local testing  
**Next**: Deploy to staging server for real-world testing
