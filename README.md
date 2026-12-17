# 🎓 Nexus: A Online Learning Platform - Backend API

A robust RESTful API built with Node.js, Express, and MongoDB for managing online learning platforms. This backend service handles course creation, enrollment tracking, and instructor management.

![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)

---

## ✨ Features

- 📚 **Course Management** - Create, read, update, and delete courses
- 👨‍🏫 **Instructor Dashboard** - Manage instructor-specific courses
- 🎯 **Popular Courses** - Filter and retrieve trending courses
- 📝 **Enrollment System** - Track student enrollments with timestamp
- 🔍 **Enrollment Verification** - Check enrollment status for users
- 🚫 **Duplicate Prevention** - Prevents duplicate enrollments automatically
- 📌 **Post Collection** - Save manually pasted Facebook and LinkedIn job or study-abroad posts

---

## 🚀 Getting Started

### Prerequisites

- Node.js (v20 or higher)
- MongoDB Atlas account or local MongoDB instance
- npm or yarn package manager

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-repository-url>
   cd backend_olp
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   
   Create a `.env` file in the root directory:
   ```env
   DB_USER=your_mongodb_username
   DB_PASS=your_mongodb_password
   ```

4. **Start the server**
   ```bash
   npm start
   ```

The server will run on `https://backend-olp.vercel.app`

For Firebase ID-token verification, configure `FIREBASE_SERVICE_ACCOUNT_JSON` with minified server-side Firebase service-account JSON. Alternatively, set `GOOGLE_APPLICATION_CREDENTIALS` to an application-default credential path, or use `FIREBASE_SERVICE_ACCOUNT_PATH` for a local service-account JSON file. Never expose these credentials in frontend environment variables or commit them. Post Collection create/edit endpoints return `503` until authentication is configured.

The Post Collection API uses an isolated MongoDB database named `postCollectionServices`; course collections remain unchanged. Set `VITE_API_BASE_URL` in the frontend to the backend origin when using a non-default API host.

---

## 📡 API Endpoints

### 🔵 Course Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/course/popular` | Retrieve all popular courses |
| `GET` | `/allCourses` | Get all available courses |
| `GET` | `/myCourses/:email` | Get courses by instructor email |
| `GET` | `/myCourse/:id` | Get specific course by ID |
| `GET` | `/course/:id` | Get course details by ID |
| `POST` | `/dashboard/addCourse` | Create a new course |
| `PUT` | `/updatedCourse/:id` | Update existing course |
| `DELETE` | `/delete/:id` | Delete a course |

### 🔵 Enrollment Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/enroll/check?email=&courseID=` | Check if user is enrolled |
| `GET` | `/myenroll/:email` | Get all enrollments for a user |
| `POST` | `/enroll` | Enroll user in a course |

### 📌 Post Collection Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/post-collection/extract` | Classify and extract fields from manually pasted post text (Firebase ID token required) |
| `GET` | `/post-collection/posts` | List public posts; optionally filter with `?category=job` or `?category=study_abroad` |
| `GET` | `/post-collection/posts/:id` | View a public post, or an owner's private post |
| `GET` | `/post-collection/my-posts` | List the signed-in user's posts |
| `POST` | `/post-collection/posts` | Save a post (Firebase ID token required) |
| `PATCH` | `/post-collection/posts/:id` | Edit an owned post (Firebase ID token required) |
| `DELETE` | `/post-collection/posts/:id` | Delete an owned post (Firebase ID token required) |

Post content is never retrieved from its source URL. Users must paste and confirm the complete post content themselves.

---

## 🗄️ Database Structure

### Collections

#### `courses`
```javascript
{
  _id: ObjectId,
  title: String,
  description: String,
  courseType: String,
  instructor: {
    name: String,
    email: String
  },
  price: Number,
  createdAt: Date
}
```

#### `enroll`
```javascript
{
  _id: ObjectId,
  email: String,
  course: [{
    _id: String,
    title: String,
    enrollAt: Date
  }]
}
```

---

## 🛠️ Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js v5.2.1
- **Database:** MongoDB with MongoDB Atlas
- **ODM:** MongoDB Native Driver v7.0.0
- **Middleware:** 
  - CORS v2.8.5
  - dotenv v17.2.3

---

## 🔒 Security Features

- Environment variable protection for database credentials
- CORS enabled for cross-origin requests
- MongoDB connection with Stable API versioning
- Input validation for enrollment endpoints

---

## 📝 License

This project is licensed under the ISC License.

---

## 📧 Contact

**Developer:** Md Ashikul Islam  
**Email:** mdashikulisalm27889@gmail.com

For questions, support, or feedback, feel free to reach out!

---

## 🙏 Acknowledgments

- MongoDB Atlas for database hosting
- Express.js community for excellent documentation
- Node.js community for continuous support

---

