# CrowdCivicFix MVP - Setup & Deployment Guide

## 🚀 Quick Start

### Prerequisites
- Node.js 16+
- PostgreSQL 12+
- npm/yarn

### Backend Setup

1. **Install Dependencies**
```bash
cd backend
npm install
```

2. **Configure Environment**
```bash
cp .env.example .env
# Edit .env with your settings
```

3. **Database Setup**
```bash
# Create PostgreSQL database
createdb crowdcivicfix

# Run migrations
npm run migrate
```

4. **Start Backend**
```bash
npm run dev
# Backend runs on http://localhost:5000
```

### Frontend Setup

1. **Install Dependencies**
```bash
cd frontend
npm install
```

2. **Start Frontend**
```bash
npm run dev
# Frontend runs on http://localhost:3000
```

3. **Build for Production**
```bash
npm run build
npm start
```

## 📋 MVP Feature Checklist

### ✅ Core Features
- [x] User authentication (phone-based)
- [x] Job creation for leaders
- [x] Contribution tracking
- [x] Worker applications
- [x] Photo uploads (before/after)
- [x] 24-hour hold period
- [x] Automatic payment release (with admin verification)
- [x] Disposal proof tracking

### ✅ Fraud Controls
- [x] Minimum 3 contributors required
- [x] Geo-tagged photo validation
- [x] Timestamped uploads
- [x] Same-device detection
- [x] Public ledger view
- [x] Worker payout limits (₹50k/month)
- [x] Rapid transaction detection

### ✅ Admin Features
- [x] Verification queue
- [x] Manual job approval
- [x] Dispute resolution
- [x] Fraud alerts
- [x] Compliance logging
- [x] Payment release controls

## 🏗 Architecture

### Database Schema
```
users (id, phone_number, role, city, kyc_verified)
jobs (id, leader_id, title, target_amount, current_amount, status)
contributors (id, job_id, user_id, amount, device_id)
job_workers (id, job_id, worker_id, payout_amount, photos)
disposal_proofs (id, job_id, worker_id, proof_image)
payments (id, job_id, worker_id, amount, status)
disputes (id, job_id, reason, status)
admin_verifications (id, job_id, verification_type, status)
compliance_logs (id, job_id, action, details)
```

### API Endpoints

**Authentication**
- `POST /api/auth/register` - Phone-based signup
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile

**Jobs**
- `POST /api/jobs` - Create job (leader only)
- `GET /api/jobs` - List jobs
- `GET /api/jobs/:id` - Get job details
- `PUT /api/jobs/:id/status` - Update job status
- `POST /api/jobs/:id/contribute` - Contribute to job

**Workers**
- `GET /api/workers/profile` - Get worker profile
- `POST /api/workers/:job_id/apply` - Apply as worker
- `POST /api/workers/:job_id/upload-photos` - Upload work photos

**Payments**
- `POST /api/payments/payout` - Initiate worker payout
- `POST /api/payments/:job_id/refund` - Process refunds
- `GET /api/payments/history/mine` - Payment history

**Admin**
- `GET /api/admin/verification-queue` - Jobs pending review
- `POST /api/admin/verify-release/:job_id` - Approve payment release
- `POST /api/admin/verify-disposal/:disposal_id` - Verify disposal proof
- `GET /api/admin/fraud-alerts` - Fraud detection alerts

## 💰 Business Model (MVP)

- **Platform Fee**: ₹500 flat per job
- **Max Job Amount**: ₹10,000
- **Worker Payout**: Proportional split of current_amount
- **Refund Policy**: Automatic proportional refund of unused funds

## 📊 Key Metrics to Track (First 30 Jobs)

1. **Dispute Rate** - % of jobs with disputes
2. **Disposal Proof Completion** - % with valid proof
3. **Worker Earnings** - Average per worker
4. **Fraud Attempts** - % flagged as suspicious
5. **Refund Rate** - % of jobs needing refunds
6. **Trust Score** - Contributor satisfaction

## 🔐 Security & Compliance

### Fraud Prevention
- Device fingerprinting
- Geolocation validation (max 2km from job)
- Rapid transaction detection
- Minimum contributor threshold
- Same-device transaction limits

### Data Privacy
- Phone numbers hashed in logs
- Photos stored with timestamps
- Geo-data encrypted
- Compliance audit trail
- GDPR-ready data structures

## 🏛 Legal T&Cs Summary (MVP)

**4 Core Clauses:**
1. Platform is facilitator only - no liability for project outcomes
2. Workers are independent contractors - not employees
3. Disposal responsibility lies with workers - not platform
4. Verification responsibility lies with leaders - not platform

See `LEGAL_TERMS.md` for full terms.

## 📱 Admin Verification Workflow

### For First 20-30 Jobs:

1. **Leader creates job** → Job goes to `hold` status
2. **Contributors fund** → Real-time tracking
3. **Workers complete** → Upload photos + timestamps
4. **Admin reviews** on `/admin/dashboard`:
   - Check contributor list (min 3?)
   - Check worker photos (clear before/after?)
   - Check dispute count (zero?)
   - Check fraud alerts (none?)
5. **Admin decision**:
   - ✓ Approve → Auto-release all worker payouts
   - ✗ Flag → Job goes to investigation/dispute
6. **Automatic refund** if not fully funded

## ⚡ Next Steps After MVP (Not in Scope)

- [ ] WhatsApp integration
- [ ] AI-based pricing
- [ ] Public spot mapping
- [ ] Rating system
- [ ] Community wallet
- [ ] Multi-city expansion
- [ ] Contract deployments

## 🔧 Troubleshooting

### Database Connection Issues
```bash
# Check PostgreSQL is running
psql -U postgres -c "SELECT version();"

# Reset database
dropdb crowdcivicfix
createdb crowdcivicfix
npm run migrate
```

### Token Expiration
- Default JWT expiration: 7 days
- Change in `.env` with `JWT_EXPIRE=30d`

### Image Upload Issues
- Currently uses base64 in MVP
- Later: Migrate to AWS S3 (keys in `.env`)

## 📝 Environment Variables

### Backend (.env)
```
NODE_ENV=development
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=crowdcivicfix
DB_USER=postgres
DB_PASSWORD=your_password
JWT_SECRET=your_jwt_secret_key_here
ADMIN_EMAIL=admin@crowdcivicfix.local
APP_URL=http://localhost:3000
API_URL=http://localhost:5000
```

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:5000
```

## 📞 Support

For questions or issues:
1. Check `LEGAL_TERMS.md` for compliance questions
2. Review fraud controls in `backend/src/utils/fraud.js`
3. Check API contracts in `backend/src/routes/`
4. Review frontend components in `frontend/pages/`

---

**MVP Status**: Ready for local testing
**Target Launch**: Single city, 20-30 jobs initial
**Risk Level**: Low (capped, regulated, manual approval)
