# Box Office — Event Management & Electronic Ticket Booking

Υποχρεωτική εργασία, **Τεχνολογίες Εφαρμογών Διαδικτύου** (ΣΤ΄ εξάμηνο).
Πλήρης τεκμηρίωση: `report/TEDI-2026-Τεκμηρίωση.pdf`.

## Stack

| Layer | Technology |
|---|---|
| Database | PostgreSQL 17 |
| Backend | NestJS 11, TypeORM, Passport/JWT |
| Frontend | React 19, Vite, TanStack Router + Query, Tailwind CSS 4 |
| Shared | TypeScript types + Zod schemas (`packages/shared`) |

Monorepo με npm workspaces: `apps/api`, `apps/web`, `packages/shared`.

---

## Setup

### 1. Prerequisites

- Node.js 20 LTS+
- PostgreSQL 17
- [mkcert](https://github.com/FiloSottile/mkcert) — for local HTTPS

### 2. Install

```bash
npm install
```

### 3. TLS certificates

Η εφαρμογή τρέχει **αποκλειστικά** σε HTTPS. Τα πιστοποιητικά δεν βρίσκονται στο
repository — παράγονται τοπικά:

```bash
mkcert -install
mkdir certs && cd certs
mkcert localhost 127.0.0.1 ::1
cd ..
```

Παράγονται τα `certs/localhost+2.pem` και `certs/localhost+2-key.pem`.

### 4. Database

```bash
psql -U postgres -c "CREATE USER tedi WITH PASSWORD 'tedi' CREATEDB;"
psql -U postgres -c "CREATE DATABASE tedi_db OWNER tedi;"
```

### 5. Environment

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Συμπληρώστε στο `apps/api/.env`:

```
JWT_SECRET=<τυχαία συμβολοσειρά>
ADMIN_PASSWORD=<κωδικός διαχειριστή>
```

Για το `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### 6. Schema + seed

```bash
npm run build:shared
npm run migration:run -w apps/api   # δημιουργεί το σχήμα
npm run seed -w apps/api            # διαχειριστής + κατηγορίες
npm run seed:demo -w apps/api       # δείγμα δεδομένων
```

### 7. Run

```bash
npm run dev
```

| URL | |
|---|---|
| https://localhost:5173 | Η εφαρμογή |
| https://localhost:3030/api | REST API |
| https://localhost:3030/api/docs | Swagger |

> Ανοίξτε **πρώτα** το `https://localhost:3030/api/health` ώστε ο browser να
> αποδεχθεί το πιστοποιητικό της θύρας 3030. Αλλιώς οι κλήσεις και οι εικόνες
> αποτυγχάνουν με σφάλματα που μοιάζουν με CORS.

---

## Demo accounts

Μετά το `seed:demo`, όλοι οι λογαριασμοί έχουν κωδικό **`Passw0rd!`**:

| Username | Ρόλος στο demo |
|---|---|
| `eleni.markou` | Διοργανώτρια (συναυλίες) |
| `nikos.vlachos` | Διοργανωτής (τεχνολογία) — έχει και κρατήσεις |
| `sofia.dimou` | Διοργανώτρια (Θεσσαλονίκη) |
| `giorgos.petrou` | Διοργανωτής (Πάτρα) |
| `thanos.rigas` | Διοργανωτής (Κρήτη) |
| `maria.kosta` | Κυρίως συμμετέχουσα — πολλές κρατήσεις & μηνύματα |
| `anna.pending` | **Εκκρεμεί έγκριση** — για τη δοκιμή του §4 |

Ο διαχειριστής είναι αυτός του `ADMIN_USERNAME` στο `.env` σας.

---

## Recommendation model (§13)

Ο αλγόριθμος **Biased Matrix Factorization** υλοποιείται εκ του μηδενός στο
`apps/api/src/recommendations/biased-mf.ts` (καμία βιβλιοθήκη ML).

### Dataset

Το dataset **δεν περιλαμβάνεται** στο repository (~1.5 GB, υλικό μαθήματος).
Κατεβάστε το από το e-class και αποσυμπιέστε στο `dataset/`, μετά:

```bash
npm run import:dataset -w apps/api -- ./dataset
```

Διαβάζονται μόνο τα `event_interest.csv` και `event_attendees.csv` — τα υπόλοιπα
περιγράφουν *χαρακτηριστικά*, τα οποία η παραγοντοποίηση πινάκων δεν αξιοποιεί
(βλ. §8.4 της τεκμηρίωσης).

### Training

Η εκπαίδευση γίνεται **μετά** τη δημιουργία των αλληλεπιδράσεων:

```bash
# Ως διαχειριστής, από το UI:  /admin  →  ή με curl:
curl -k -X POST https://localhost:3030/api/recommendations/train \
  -H "Authorization: Bearer <admin access token>" \
  -H "Content-Type: application/json" -d '{}'
```

Οι συστάσεις εμφανίζονται στην αρχική σελίδα του συνδεδεμένου χρήστη.

---

## Scripts

| Command | |
|---|---|
| `npm run dev` | Όλα σε development |
| `npm run build` | Build για παραγωγή |
| `npm run migration:run -w apps/api` | Εφαρμογή migrations |
| `npm run migration:revert -w apps/api` | Αναίρεση τελευταίου |
| `npm run seed -w apps/api` | Διαχειριστής + κατηγορίες |
| `npm run seed:demo -w apps/api` | Καθαρισμός + δείγμα δεδομένων |
| `npm run import:dataset -w apps/api -- ./dataset` | Εισαγωγή dataset |

## Not in the repository

`node_modules/` · `.env` · `certs/` · `uploads/` · `dataset/` · `dist/`