# Circuli

Circuli is a comprehensive rental marketplace mobile application built with React Native and Node.js/Express. The platform allows users to rent out products (electronics, sports equipment, cameras, etc.) and discover available items in their area. Key features include product discovery, booking management, secure payments with OTP verification, real-time chat, AI-powered product analysis from images, and trust scoring system for borrowers.

![Circuli App Screenshot](screen.png)

## Architecture

- **Backend**: Node.js + Express API server with PostgreSQL database
- **Frontend**: React Native mobile app (iOS/Android) with TypeScript
- **Database**: PostgreSQL with Knex.js ORM for migrations and seeding
- **Authentication**: JWT-based auth with role-based access
- **AI Features**: OpenRouter vision API for product analysis
- **File Storage**: Cloudinary and Google Cloud Storage integration

## Tech Stack

### Backend
- Node.js (>=16.0.0)
- Express.js
- PostgreSQL
- Knex.js (ORM)
- JWT for authentication
- Cloudinary/Google Cloud Storage for file uploads
- OpenRouter API for AI vision
- Docker for containerization
- Jest for testing

### Frontend
- React Native 0.81.4
- React 19.1.0
- TypeScript
- Metro bundler
- AsyncStorage for local storage
- React Native image picker
- Jest for testing

## Prerequisites

Before running the application, ensure you have the following installed:

### System Requirements
- Node.js >=16.0.0 (Frontend: >=20.0.0)
- npm or yarn package manager
- PostgreSQL database (local installation or Docker)
- Git

### Mobile Development
- For iOS: macOS with Xcode
- For Android: Android Studio with SDK and emulator/device

### Optional Tools
- Docker and Docker Compose (for containerized development)
- PostgreSQL client (pgAdmin, psql CLI, or similar)

## Installation

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp env.example .env
   ```

   Edit `.env` and configure the following variables (see Environment Configuration section below).

### Frontend Setup
Follow https://reactnative.dev/docs/set-up-your-environment to setup your environment
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start Metro bundler
   ```bash
   npm start
   ```

4. Build and run the app on your emulator/device
   ```bash
   npm run android
   ```

## Database Setup

### Option 1: Local PostgreSQL

1. Install PostgreSQL on your system
2. Create a database for the project
3. Update your `backend/.env` file with the database connection details:
   ```
   DATABASE_URL=postgresql://username:password@localhost:5432/database_name
   ```

### Option 2: Docker Setup

1. Ensure Docker and Docker Compose are installed
2. From the backend directory:
   ```bash
   # Create database container
   npm run db:create

   # Run migrations
   npm run migrate

   # Seed with sample data
   npm run seed

   # Or run all setup steps
   npm run setup-db-seed
   ```

### Database Initialization

After setting up your database connection:

```bash
cd backend

# Run database migrations
npm run migrate

# Seed with sample data (categories, sample products)
npm run seed

# Or initialize everything at once
npm run setup-db
```

This will create tables for users, products, rentals, reviews, chat, trust scores, and other application data.

## Environment Configuration

### Backend (.env)

The backend requires the following environment variables. Copy `env.example` to `.env` and configure:

```env
# Server Configuration
PORT=3001
NODE_ENV=development

# Database Connection
DATABASE_URL=postgresql://username:password@localhost:5432/circuli_db

# Authentication
JWT_SECRET=your-super-secure-jwt-secret-here

# File Upload Services (choose one or both)
CLOUDINARY_URL=cloudinary://api_key:api_secret@cloud_name
GCLOUD_PROJECT_ID=your-gcp-project-id
GOOGLE_CLOUD_STORAGE_BUCKET=your-bucket-name

# AI Vision Service
OPENROUTER_API_KEY=your-openrouter-api-key
LOG_LLM_RESPONSE=true
```

### Frontend API Configuration

The frontend connects to the backend API. Configure the API base URL in `frontend/src/config/api.js`:

```javascript
// For iOS simulator
const BASE_URL = 'http://localhost:3001/api';

// For Android emulator
const BASE_URL = 'http://10.0.2.2:3001/api';

// For physical device, use your computer's IP
// const BASE_URL = 'http://YOUR_LOCAL_IP:3001/api';
```

## Running the Application

### Start Backend

1. Navigate to backend directory:
   ```bash
   cd backend
   ```

2. For development:
   ```bash
   npm run dev
   ```

3. For production:
   ```bash
   npm run start
   ```

The backend will start on port 3001 (or your configured PORT).

### Start Frontend

1. Navigate to frontend directory:
   ```bash
   cd frontend
   ```

2. Start Metro bundler:
   ```bash
   npm run start
   ```

3. In a new terminal, run on iOS:
   ```bash
   npm run ios
   ```

4. Or run on Android:
   ```bash
   npm run android
   ```


For more detailed API specifications and development information, refer to:
- `backend/backend.SPEC.md`
- `frontend/frontend.SPEC.md`


NB: The commit history has been purged due to the presence of secrets in it, contact the authors for the full commit history.
