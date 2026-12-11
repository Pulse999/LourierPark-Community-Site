# 🏡 LourierPark Community Platform

<p align="center">
  <strong>Our Neighbourhood, Our Home.</strong>
  <br />
  A digital home for the LourierPark community in Bloemfontein, Free State, South Africa.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Node.js-Backend-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-API-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma" />
  <img src="https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
</p>

---

## 📖 About the Project

**LourierPark Community Platform** is a community-focused digital platform designed to connect residents, highlight local businesses, improve access to neighbourhood information, and make community resources easier to discover.

The platform brings important community information together in one accessible place, creating a central online presence for LourierPark.

It is being developed with a focus on usability, accessibility, responsive design, security, and long-term maintainability.

### Project Objectives

- Establish a central digital presence for LourierPark.
- Improve communication through community news and announcements.
- Make local businesses and services easier to discover.
- Provide information about community facilities, parks, and recreation.
- Share important safety information and community alerts.
- Give authorised administrators the tools to manage and publish website content.

---

## ✨ Platform Features

### 🌍 Public Community Website

| Feature | Description |
|---|---|
| Home | Community introduction, featured content, and neighbourhood highlights. |
| About LourierPark | Information about the neighbourhood and its community. |
| Community News | Published news articles and community announcements. |
| Events | Community activities and upcoming events. |
| Safety & Security | Important neighbourhood safety information. |
| Local Directory | Discover local businesses, services, and organisations. |
| Community Facilities | Information about neighbourhood facilities and resources. |
| Parks & Recreation | Dedicated information about local parks and recreational spaces. |
| Contact | Community contact information and communication channels. |

### 📰 News & Announcements Management

The platform includes a dedicated administrative news management system.

Features include:

- Create, edit, publish, unpublish, and archive community posts.
- Rich-text article editing powered by TipTap.
- Featured news articles.
- Article cover image uploads.
- Public news listing and individual article pages.
- Category-based content organisation.
- Publication status management.

#### Community Alerts

Dedicated content types support important community information:

- Missing persons.
- Missing pets.
- Safety alerts.

Missing-alert case statuses include:

`ACTIVE` · `SIGHTED` · `FOUND` · `REUNITED` · `CLOSED`

Publication status and missing-alert case status are managed separately.

### 🏢 Local Business Directory

A central directory for discovering businesses and services operating within the community.

Planned directory categories include:

- Food and catering.
- Baking and homemade goods.
- Car washes.
- Plumbing and electrical services.
- Woodworking and maintenance.
- Gardening and lawn care.
- Printing and internet cafés.
- Other local services.

Business directory content is managed by authorised administrators.

### 🔐 Administration & Access Control

The administrative environment is designed around controlled access and role-based permissions.

Key capabilities include:

- Secure administrator authentication.
- Role-based access control (RBAC).
- Permission-based route protection.
- Multiple administrative roles.
- Controlled content publishing.
- Administrator management.
- Media upload permissions.
- Protected administrative API endpoints.

The **Super Administrator** retains exclusive control over assigning, changing, and removing administrator roles and permissions.

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| React | Component-based user interface |
| TypeScript | Type safety and maintainability |
| Vite | Development server and production bundling |
| Tailwind CSS | Utility-first styling |
| React Router | Client-side routing |
| Lucide React | Interface icons |
| TipTap | Rich-text content editing |

### Backend

| Technology | Purpose |
|---|---|
| Node.js | Server-side runtime |
| Express.js | REST API and routing |
| TypeScript | Backend type safety |
| Prisma ORM | Database access and schema management |
| PostgreSQL | Relational database |
| Zod | Schema validation |
| JSON Web Tokens | Administrator authentication |
| express-rate-limit | API request rate limiting |
| @vercel/blob | Article image storage |

### Development & Security

- Git and GitHub for version control.
- GitHub Actions for CI workflows.
- TypeScript build validation.
- CodeQL code scanning.
- Gitleaks secret scanning.
- Dependency vulnerability auditing.
- Protected GitHub branches and pull requests.

---

## 🏗️ Architecture Overview

The platform follows a separated frontend/backend architecture.

```text
┌───────────────────────────────────────────┐
│             PUBLIC WEBSITE                │
│                                           │
│  Home │ News │ Events │ Directory │ Parks │
│                                           │
│             React + TypeScript            │
└─────────────────────┬─────────────────────┘
                      │
                      │ HTTP / REST API
                      ▼
┌───────────────────────────────────────────┐
│              EXPRESS API                  │
│                                           │
│ Authentication │ Authorization │ Rate     │
│ Limiting       │ Validation     │ Routes  │
│                                           │
│              Node.js + TypeScript         │
└─────────────────────┬─────────────────────┘
                      │
             ┌────────┴────────┐
             ▼                 ▼
┌─────────────────────┐  ┌─────────────────┐
│    PostgreSQL       │  │   Vercel Blob   │
│                     │  │                 │
│ Community content   │  │ Article images  │
│ Admin accounts      │  │ Uploaded media  │
│ Roles & permissions │  │                 │
│ Business directory  │  │                 │
└─────────────────────┘  └─────────────────┘
```

---

## 📁 Repository Structure

```text
LourierPark-Community-Site/
│
├── .github/
│   └── workflows/                 # CI and security workflows
│
├── pages/
│   ├── admin/
│   │   └── NewsManagementPage.tsx # News administration
│   ├── CommunityFacilitiesPage.tsx
│   ├── CommunityNewsPage.tsx
│   ├── CommunityNewsArticlePage.tsx
│   └── ParksAndRecreationPage.tsx
│
├── public/
│   └── images/                    # Public website assets
│
├── server/
│   ├── prisma/
│   │   ├── migrations/            # Database migrations
│   │   ├── schema.prisma          # Database schema
│   │   └── seed.ts                # Database seed data
│   │
│   ├── src/
│   │   ├── controllers/           # API controllers
│   │   ├── middleware/            # Authentication, security and rate limits
│   │   ├── routes/                # API route definitions
│   │   ├── generated/             # Generated Prisma client
│   │   └── app.ts                 # Express application
│   │
│   ├── package.json
│   └── tsconfig.json
│
├── src/
│   ├── components/
│   │   ├── admin/
│   │   │   └── RichTextEditor.tsx
│   │   ├── Navbar.tsx
│   │   └── ...
│   │
│   ├── data/                      # Website content and data
│   ├── styles/
│   │   └── index.css
│   ├── App.tsx
│   └── main.tsx
│
├── index.html
├── package.json
├── package-lock.json
└── README.md
```

---

## ⚙️ Getting Started

### Prerequisites

Install the following before running the project:

- Node.js 20.19+ or 22.12+
- npm
- Git
- PostgreSQL database
- A Vercel Blob store for article image uploads

### 1. Clone the repository

```bash
git clone https://github.com/Pulse999/LourierPark-Community-Site.git

cd LourierPark-Community-Site
```

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Install backend dependencies

```bash
cd server
npm install
cd ..
```

### 4. Configure environment variables

Create the appropriate `.env` files using the examples below. Never commit real credentials, API keys, database passwords, or tokens.

**Root `.env`**

```env
VITE_API_URL=http://localhost:5000/api
```

**Server `.env`**

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/lourierpark"

JWT_SECRET="replace-with-a-secure-secret"

BLOB_READ_WRITE_TOKEN="your-vercel-blob-token"

NODE_ENV="development"

PORT=5000
```

Additional environment variables may be required depending on the current server configuration. Check the server configuration and existing environment validation before running the application.

### 5. Prepare the database

From the `server` directory:

```bash
npx prisma generate
npx prisma migrate dev
```

If the project requires seed data:

```bash
npx prisma db seed
```

### 6. Start the backend

From the `server` directory:

```bash
npm run dev
```

### 7. Start the frontend

Open a second terminal in the repository root:

```bash
npm run dev
```

Open the local URL provided by Vite, normally:

```text
http://localhost:5173
```

The backend normally runs on:

```text
http://localhost:5000
```

---

## 🧪 Build & Validation

### Frontend

From the repository root:

```bash
npm run build
npm audit
```

### Backend

From the `server` directory:

```bash
npm run build
npm audit
```

### Prisma

```bash
npx prisma validate
npx prisma generate
```

Run these checks before submitting changes for review.

---

## 🔒 Security Practices

Security is an important part of the platform's development.

Current security measures include:

- Protected administrator endpoints.
- Role-based and permission-based authorisation.
- CSRF protection for protected administrative operations.
- Rate limiting on public news, administrative news, and media upload endpoints.
- Image MIME-type and file-signature validation.
- Image upload size restrictions.
- Sanitised image filenames.
- Environment-based secret management.
- GitHub secret scanning through Gitleaks.
- CodeQL static code analysis.
- Dependency vulnerability auditing.

### Media Uploads

Article images are uploaded to Vercel Blob.

The upload endpoint supports:

- JPEG
- PNG
- WebP

The server enforces a maximum upload size of 4 MB and validates the uploaded file signature before storage.

---

## 🌿 Git Workflow

The project uses GitHub for source control and collaborative development.

Primary branches:

| Branch | Purpose |
|---|---|
| `main` | Stable integration and production-ready code |
| `develop` | Development and feature integration |

Recommended workflow:

```bash
git switch develop
git pull origin develop

git switch -c feature/your-feature-name

# Make changes

git add .
git commit -m "feat: describe your changes"

git push origin feature/your-feature-name
```

Submit a pull request for review and merge into the appropriate branch.

Use conventional commit prefixes where appropriate:

- `feat:` New functionality.
- `fix:` Bug fixes.
- `refactor:` Code restructuring.
- `docs:` Documentation changes.
- `test:` Tests and validation.
- `chore:` Maintenance tasks.

---

## 🗺️ Development Roadmap

The platform is being developed incrementally.

- [x] Public community website foundation.
- [x] Community news and announcements pages.
- [x] Individual news article page.
- [x] Administrative news management interface.
- [x] Rich-text article editor.
- [x] Missing-person, missing-pet, and safety alert content types.
- [x] Article image upload integration.
- [x] Public and administrative news API endpoints.
- [x] API rate limiting.
- [x] Initial CI and security validation workflows.
- [x] Community facilities and parks pages.

Further development areas:

- [ ] Complete end-to-end testing of public news and article publishing.
- [ ] Verify production database migrations and deployment configuration.
- [ ] Expand and populate the local business directory.
- [ ] Complete community events management.
- [ ] Integrate verified neighbourhood map information.
- [ ] Expand accessibility and performance testing.
- [ ] Refine community submission and administrator approval workflows.
- [ ] Expand automated backend and frontend test coverage.

---

## 📸 Community Photography & Information

The platform aims to represent the real LourierPark community.

Community photography, local business information, facility details, and neighbourhood information should be verified before publication.

Stock photography and illustrative assets must not be presented as authentic LourierPark photographs.

Geographical boundaries, street information, and map markers must be based on verified information before being presented as factual.

---

## 🤝 Community Contributions

LourierPark is a community-focused project.

Community members, local organisations, and businesses can contribute by providing:

- Verified neighbourhood photographs.
- Historical information about LourierPark.
- Local business details.
- Community organisation information.
- Event information.
- Suggestions for improving the platform.

Public contributions are subject to administrative review and approval before publication.

---

## 🔐 Privacy & Access

The public website does not require visitor accounts or public login.

Administrative functionality is restricted to authorised administrators with the appropriate permissions.

The platform is designed to make community information accessible without requiring residents to create accounts.

---

## 📄 License

Unless otherwise specified, the source code and project assets are maintained by the project owner. Contact the repository owner before reusing or redistributing project-specific assets.

---

<p align="center">
  <strong>LourierPark Community Platform</strong>
  <br />
  <em>Our Neighbourhood, Our Home.</em>
  <br /><br />
  Built to bring our community closer.
</p>
