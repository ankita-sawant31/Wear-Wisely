# Wear Wisely – Smart Clothing & Wardrobe Management

**Wear Wisely** is a MERN stack web application that helps users manage their personal wardrobe and track how often they wear their clothes. It allows users to add clothing items with photos, organize them by category, monitor their washing cycles, and know when an item needs to be washed.

The application uses a configurable wear limit for each clothing item. When the limit is reached, the item is automatically marked as Dirty and the user is notified that it is time to wash it.

**GitHub Repository:** https://github.com/ankita-sawant31/Wear-Wisely

**Project Type:** MERN Stack Web Application  
**Development Status:** Local development version

---

## 1. Project Objectives

The main objectives of Wear Wisely are:

- Make wardrobe management easier and more organized.
- Track how many times each clothing item has been worn.
- Help users remember when clothes need washing.
- Provide a simple interface to manage clothing items.
- Store clothing photographs and retrieve them when needed.

## 2. Features and Functionality

### Dashboard
- View an overview of wardrobe information.
- Navigate to the My Wardrobe section.
- Access the main wardrobe management features.

### My Wardrobe
- Add new clothing items with photographs.
- View clothing details and images.
- Search clothing items by name.
- Filter clothes by category and status.
- Delete clothing items.

### Smart Wear Tracking
- Set a washing limit for each clothing item.
- Mark an item as Worn.
- Automatically increase the lifetime wear count.
- Track the number of wears in the current washing cycle.
- Automatically change the status to Dirty when the wear limit is reached.
- Display a "Time to Wash!" notification when the limit is reached.
- Mark an item as Washed to reset its current washing cycle without resetting its lifetime wear count.

### Image Management
- Upload clothing images.
- Validate supported image formats.
- Limit image uploads to 5 MB.
- Store and retrieve images using MongoDB GridFS.
- Preserve support for legacy `/uploads` images.

### User Interface
- Dashboard and My Wardrobe navigation.
- Separate hero sections for both pages.
- Responsive layouts for desktop and mobile.
- Cream, beige and soft-green fashion-inspired design.

## 3. Technologies Used

| Category | Technologies |
|---|---|
| Frontend | React 19, HTML, CSS, JavaScript |
| Build Tool | Vite |
| Routing | React Router DOM |
| HTTP Requests | Axios |
| Backend | Node.js, Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Image Upload | Multer |
| Image Storage | MongoDB GridFS |
| Development Tools | VS Code, Code0, Git, GitHub |
| Backend Testing | Node.js Test Runner |
| Frontend Quality | Oxlint |

## 4. Application Architecture

Wear Wisely follows a client-server architecture using the MERN stack.

### Architecture Flow

```text
             USER
               |
               v
       REACT FRONTEND
       (Vite Application)
               |
               v
        AXIOS REQUESTS
               |
               v
       EXPRESS BACKEND
        (REST APIs)
               |
          +----+----+
          |         |
          v         v
      MONGOOSE   GRIDFS
          |         |
          v         v
       MONGODB   CLOTHING
       DATABASE   IMAGES
```

### Frontend
The React frontend provides the user interface for adding, viewing, searching, filtering and managing clothing items.

### Backend
The Express.js backend handles API requests, validates input, manages clothing records and processes image uploads.

### Database
MongoDB stores clothing information, while GridFS handles clothing image storage and retrieval.

## 5. Project Folder Structure

```text
Wear-Wisely/
│
├── Backend/
│   ├── config/
│   │   └── db.js
│   │
│   ├── controllers/
│   │   └── clothingController.js
│   │
│   ├── middleware/
│   │   └── uploadMiddleware.js
│   │
│   ├── models/
│   │   └── Clothing.js
│   │
│   ├── routes/
│   │   └── clothingRoutes.js
│   │
│   ├── tests/
│   │   └── index.js
│   │
│   ├── utils/
│   │   └── wearCycle.js
│   │
│   ├── .env.example
│   ├── package.json
│   └── server.js
│
├── Frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   │
│   ├── index.html
│   └── package.json
│
├── screenshots/
│   ├── dashboard.png
│   └── wardrobe.png
│
├── .gitignore
└── README.md
```

## 6. Installation and Setup

### Prerequisites

Install the following before running the project:

- Node.js and npm
- MongoDB Community Server running locally, or a MongoDB Atlas database
- Git
- Visual Studio Code (recommended)

### Step 1: Clone the Repository

```bash
git clone https://github.com/ankita-sawant31/Wear-Wisely.git
```

Navigate into the project:

```bash
cd Wear-Wisely
```

### Step 2: Backend Setup

Open a terminal in the project root and run:

```bash
cd Backend
npm install
```

Create a `.env` file in the Backend folder by copying `.env.example`.

For Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

The local development configuration is:

```env
MONGO_URI=mongodb://127.0.0.1:27017/wearwise
PORT=5000
FRONTEND_ORIGIN=http://localhost:5173
```

Make sure your local MongoDB server is running before starting the backend.

If you use MongoDB Atlas instead, replace `MONGO_URI` with your own Atlas connection string. Keep your credentials private and never commit your `.env` file.

The backend also accepts `MONGODB_URI` as an alias for `MONGO_URI` to support existing local environment files.

### Step 3: Frontend Setup

Open another terminal in the project root:

```bash
cd Frontend
npm install
```

## 7. Screenshots

### Dashboard

![Wear Wisely Dashboard](screenshots/dashboard.png)

### My Wardrobe

![Wear Wisely My Wardrobe page](screenshots/wardrobe.png)

## 8. Running the Application

You need to run the backend and frontend separately.

### Start the Backend

From the Backend directory:

```bash
npm run dev
```

The backend runs on:

```text
http://localhost:5000
```

For production-style local execution, use:

```bash
npm start
```

### Start the Frontend

From the Frontend directory:

```bash
npm run dev
```

The Vite development server runs at:

```text
http://localhost:5173
```

Open the frontend URL in your browser to use Wear Wisely.

## 9. API Overview

The backend exposes REST API routes under:

```text
/api/clothes
```

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/clothes` | Retrieve clothing items |
| POST | `/api/clothes` | Add a clothing item |
| PUT | `/api/clothes/:id/status` | Update clothing status |
| PUT | `/api/clothes/:id/wear` | Record a clothing wear |
| DELETE | `/api/clothes/:id` | Delete a clothing item |
| GET | `/api/clothes/image/:id` | Retrieve a GridFS image |

Image uploads use `multipart/form-data` with the field name `image`.

The backend also supports the existing legacy `/uploads` image paths.

## 10. Smart Wear-Cycle Logic

One of the main features of Wear Wisely is its configurable washing-cycle tracking.

For example:

1. Add a T-shirt and set its washing limit to 3 wears.
2. Mark it as Worn each time you use it.
3. The application increases the lifetime wear count and current cycle count.
4. After the third wear, its status automatically changes to Dirty.
5. The application displays "Time to Wash!".
6. Select Mark as Washed.
7. The current washing-cycle count resets to zero, but the lifetime wear count remains unchanged.

This helps users track clothing usage and washing requirements more effectively.

## 11. Testing and Quality Checks

The project was reviewed and tested during development using Code0 and Node.js testing tools.

### Final Test Results

| Check | Result |
|---|---|
| Backend automated tests | 12 passed, 0 failed |
| Backend syntax checks | 6 passed |
| Frontend lint | Passed |
| Frontend production build | Passed |
| Frontend security audit | 0 vulnerabilities |
| Git diff check | Passed |
| Git ignore verification | Passed |

### Backend Tests

Run the backend tests from the project root:

```bash
node --test Backend/tests
```

The backend tests use mocks to check application logic, including controller, database and GridFS behavior.

### Frontend Lint

From the Frontend directory:

```bash
npm run lint
```

### Frontend Production Build

From the Frontend directory:

```bash
npm run build
```

The production build output is generated in the Frontend `dist` directory.

### Testing Limitations

- Live MongoDB and GridFS persistence testing has not been completed as part of the final review.
- Browser testing at desktop and mobile sizes remains to be performed.
- Mock-based tests do not verify real database availability or persistence.

## 12. Demonstration

The application can be demonstrated locally using the following workflow:

1. Start MongoDB.
2. Start the backend server.
3. Start the React frontend.
4. Open the Dashboard.
5. Navigate to My Wardrobe.
6. Add a clothing item with a photograph and wear limit.
7. View the clothing item in the wardrobe.
8. Search and filter clothing items.
9. Mark an item as Worn until its washing limit is reached.
10. Verify the Dirty status and "Time to Wash!" notification.
11. Mark the item as Washed and verify that its current cycle resets.
12. Delete a clothing item and verify its removal.

**Hosted demonstration:** Not currently available. The application is intended to be run locally.

## 13. AI Development Experience – Code0

Code0 was used as an AI coding assistant during the development of Wear Wisely.

It helped with understanding the existing project structure, implementing frontend and backend functionality, identifying errors, improving code quality and running development checks.

The AI-generated changes were reviewed, and testing was used to check the implementation. Code0 was used as an assistant rather than as a replacement for understanding and reviewing the code.

### Specific Code0 Activities

#### Activity 1 – Project Architecture and Code Understanding

- Reviewed the existing MERN project structure.
- Understood the communication between React, Express, APIs and MongoDB.
- Identified the purpose of frontend and backend files.
- Helped understand the existing application flow.

#### Activity 2 – Frontend Development

- Developed and improved React components.
- Worked on clothing forms and clothing cards.
- Added image selection and preview functionality.
- Improved frontend layout and user experience.
- Checked frontend build and code quality.

#### Activity 3 – Backend APIs and Image Upload Integration

- Worked on clothing CRUD operations.
- Implemented backend image-upload functionality.
- Integrated multipart image uploads between frontend and backend.
- Connected clothing image retrieval with frontend clothing cards.
- Reviewed API integration and backend functionality.

#### Activity 4 – Backend Refactoring and Reliability Improvements

- Identified missing GridFS image functionality in the reviewed checkout.
- Added image metadata and Multer validation.
- Implemented GridFS image upload, retrieval and deletion.
- Preserved legacy image support.
- Improved MongoDB connection handling.
- Improved validation and database error responses.
- Reported 11 passing backend tests during this activity.

#### Activity 5 – Code Refactoring and Final Testing

- Reviewed frontend and backend code quality.
- Restored frontend multipart image upload and GridFS image display integration.
- Improved wear-cycle functionality.
- Added and reviewed the `.env.example` configuration.
- Improved CORS, request cleanup and date formatting.
- Reviewed project structure, dependencies and Git ignore rules.
- Updated project documentation.
- Reported 12 passing backend tests, six syntax checks, successful frontend lint and production build.

### Learning Outcomes

Through this development process, I gained experience in:

- Building a full-stack MERN application.
- Connecting React with Express REST APIs.
- Working with MongoDB and Mongoose.
- Handling image uploads using Multer and GridFS.
- Implementing application logic and data validation.
- Testing backend functionality.
- Using AI tools for debugging, refactoring and development.
- Reviewing AI-generated code instead of accepting changes blindly.
- Managing project files using Git and GitHub.

## 14. Known Limitations and Future Improvements

### Current Limitations

- The application does not currently include user authentication.
- Clothing records do not have per-user ownership.
- Live MongoDB/GridFS and browser testing remain necessary.
- If GridFS cleanup fails after a clothing record is deleted, an image file may remain orphaned.
- The application is not ready for public deployment without additional security and testing.

### Future Improvements

- User registration and login.
- Individual user wardrobes.
- Washing reminders and notifications.
- Outfit recommendations.
- Calendar-based clothing usage tracking.
- Advanced wardrobe analytics.
- Secure deployment and production database configuration.

## 15. Security Notes

- Environment variables are used for database and server configuration.
- `.env` files and generated dependencies are excluded through Git ignore rules.
- Image uploads are restricted by file type and size.
- The backend validates request data and database identifiers.
- The application currently has no authentication or user-level authorization and should not be exposed as a public production service.

## 16. Author

**Developed by:** Ankita Sawant

**Project:** Wear Wisely

**GitHub:** https://github.com/ankita-sawant31

---

## Conclusion

Wear Wisely is a smart wardrobe management application developed using the MERN stack. It combines clothing organization, image management and configurable wear-cycle tracking to make everyday wardrobe management easier.

Developing this project provided practical experience in full-stack development, database integration, API development, testing, debugging and AI-assisted software development using Code0.

**GitHub Repository:** https://github.com/ankita-sawant31/Wear-Wisely