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

