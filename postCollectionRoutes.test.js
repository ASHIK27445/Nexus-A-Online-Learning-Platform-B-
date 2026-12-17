const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const { ObjectId } = require("mongodb");
const { classifyPost, extractPost, isSupportedPostUrl } = require("./postCollectionExtractor");
const { createPostCollectionRouter, sanitizeFields } = require("./postCollectionRoutes");

const sourceText = `Hiring: Frontend Developer
Company: Acme
Location: Dhaka
Work Mode: Hybrid
Apply before: December 20, 2026
Skills: React, JavaScript`;

function createMemoryPosts() {
  const records = new Map();
  const matches = (post, filter) =>
    Object.entries(filter).every(([key, value]) => {
      if (key === "_id") return post._id.equals(value);
      return post[key] === value;
    });

  return {
    records,
    find(filter) {
      let result = [...records.values()].filter((post) => matches(post, filter));
      const cursor = {
        sort() { return cursor; },
        skip(count) { result = result.slice(count); return cursor; },
        limit(count) { result = result.slice(0, count); return cursor; },
        toArray: async () => result,
      };
      return cursor;
    },
    async findOne(filter) {
      return [...records.values()].find((post) => matches(post, filter)) || null;
    },
    async insertOne(post) {
      const _id = new ObjectId();
      records.set(_id.toString(), { ...post, _id });
      return { insertedId: _id };
    },
    async updateOne(filter, update) {
      const post = [...records.values()].find((item) => matches(item, filter));
      if (!post) return { matchedCount: 0 };
      Object.assign(post, update.$set);
      return { matchedCount: 1 };
    },
    async deleteOne(filter) {
      const post = [...records.values()].find((item) => matches(item, filter));
      if (!post) return { deletedCount: 0 };
      records.delete(post._id.toString());
      return { deletedCount: 1 };
    },
  };
}

const posts = createMemoryPosts();
const app = express();
app.use(express.json());
app.use("/post-collection", createPostCollectionRouter({
  posts,
  firebaseAuth: {
    async verifyIdToken(token) {
      if (token === "owner") return { uid: "user-1" };
      if (token === "another-user") return { uid: "user-2" };
      const error = new Error("invalid token");
      error.code = "auth/invalid-id-token";
      throw error;
    },
  },
}));

let server;
let baseUrl;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/post-collection`;
});
after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function send(path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

test("classifies and extracts fields from pasted content", () => {
  assert.equal(classifyPost(sourceText), "job");
  const extracted = extractPost(sourceText);
  assert.equal(extracted.category, "job");
  assert.equal(extracted.fields.company, "Acme");
  assert.equal(extracted.fields.workMode, "Hybrid");
  assert.deepEqual(extracted.fields.skills, ["React", "JavaScript"]);
});

test("extracts explicit details from narrative job and study-abroad posts", () => {
  const job = extractPost(`We are hiring!
ABC Technologies is looking for a Junior Frontend Developer to join our team in Dhaka.
Requirements:
- Knowledge of JavaScript and React.js.
- Basic understanding of REST APIs.
- 0–1 year of experience.
Job Type: Full-time.
Send your CV by December 30, 2026.`);
  assert.equal(job.fields.company, "ABC Technologies");
  assert.equal(job.fields.position, "Junior Frontend Developer");
  assert.equal(job.fields.location, "Dhaka");
  assert.equal(job.fields.experience, "0–1 year of experience");
  assert.equal(job.fields.deadline, "December 30, 2026");
  assert.deepEqual(job.fields.skills, [
    "Knowledge of JavaScript and React.js",
    "Basic understanding of REST APIs",
  ]);

  const study = extractPost(`Study Abroad Scholarship
University: North Star University
Country: Canada
Degree: Master's
Subject: Computer Science
Funding: Fully funded
IELTS requirement: 6.5
Application deadline: March 1, 2027`);
  assert.equal(study.category, "study_abroad");
  assert.equal(study.fields.university, "North Star University");
  assert.equal(study.fields.englishRequirement, "IELTS requirement: 6.5");
  assert.equal(study.fields.deadline, "March 1, 2027");
});

test("normalizes stylized headings and extracts application and section details", () => {
  const post = extractPost(`𝗛𝗶𝗿𝗶𝗻𝗴 | 𝗙𝗿𝗼𝗻𝘁𝗲𝗻𝗱 𝗗𝗲𝘃𝗲𝗹𝗼𝗽𝗲𝗿 | 𝗥𝗲𝗮𝗰𝘁 / 𝗡𝗲𝘅𝘁.𝗷𝘀 / 𝗩𝘂𝗲.𝗷𝘀
Beaearth is hiring a skilled Frontend Developer to develop and maintain modern, responsive web applications.
𝗝𝗼𝗯 𝗗𝗲𝘁𝗮𝗶𝗹𝘀:
- Position: Frontend Developer
- Company: Beaearth
- Employment Type: Full-time
- Experience: 2+ Years
- Working Days: Sunday–Thursday (5 days)
- Salary: Negotiable
𝗘𝗱𝘂𝗰𝗮𝘁𝗶𝗼𝗻 & 𝗥𝗲𝗾𝘂𝗶𝗿𝗲𝗺𝗲𝗻𝘁𝘀:
- Bachelor's degree in CSE, Software Engineering or a related field.
- 2+ years of frontend development experience.
- Proficiency in React.js or Vue.js.
- Strong knowledge of JavaScript (ES6+), HTML5 and CSS3.
𝗞𝗲𝘆 𝗥𝗲𝘀𝗽𝗼𝗻𝘀𝗶𝗯𝗶𝗹𝗶𝘁𝗶𝗲𝘀:
- Develop frontend applications using React or Vue.
- Implement SEO best practices and optimize landing pages.
𝗔𝗽𝗽𝗹𝗶𝗰𝗮𝘁𝗶𝗼𝗻 𝗗𝗲𝗮𝗱𝗹𝗶𝗻𝗲: 25 December 2026
𝗛𝗼𝘄 𝘁𝗼 𝗔𝗽𝗽𝗹𝘆:
Apply via LinkedIn: https://lnkd.in/gRNTxsh2
Or email your CV to career@beaearth.com
Subject: Frontend Developer`);

  assert.equal(post.category, "job");
  assert.equal(post.fields.company, "Beaearth");
  assert.equal(post.fields.position, "Frontend Developer");
  assert.equal(post.fields.jobType, "Full-time");
  assert.equal(post.fields.workMode, null);
  assert.equal(post.fields.location, null);
  assert.equal(post.fields.workingDays, "Sunday–Thursday (5 days)");
  assert.equal(post.fields.deadline, "25 December 2026");
  assert.equal(post.fields.education, "Bachelor's degree in CSE, Software Engineering or a related field");
  assert.equal(post.fields.responsibilities, "Develop frontend applications using React or Vue.\nImplement SEO best practices and optimize landing pages.");
  assert.match(post.fields.howToApply, /Apply via LinkedIn/);
  assert.equal(post.fields.applicationLink, "https://lnkd.in/gRNTxsh2");
  assert.equal(post.fields.email, "career@beaearth.com");
  assert.deepEqual(post.fields.skills, [
    "Proficiency in React.js or Vue.js",
    "Strong knowledge of JavaScript (ES6+), HTML5 and CSS3",
  ]);
});

test("extracts multi-position salary ranges and work details from decorated headings", () => {
  const post = extractPost(`🚀 WE’RE HIRING | CORECRAFT SOLUTIONS
We’re expanding our team and looking for passionate, talented developers.
💼 𝗢𝗣𝗘𝗡 𝗣𝗢𝗦𝗜𝗧𝗜𝗢𝗡𝗦
1. Full Stack Developer
2. Backend Developer
3. Frontend Developer
4. App Developer
💰 𝗦𝗔𝗟𝗔𝗥𝗬 𝗥𝗔𝗡𝗚𝗘
1. Full Stack Developer: ৳35,000 – ৳40,000/month
2. Backend Developer: ৳30,000 – ৳35,000/month
3. Frontend Developer: ৳22,000 – ৳28,000/month
4. App Developer: ৳22,000 – ৳25,000/month
🧠 𝗜𝗡𝗧𝗥𝗢𝗗𝗨𝗖𝗜𝗡𝗚 𝗢𝗨𝗥 𝗔𝗜 𝗣𝗥𝗢𝗠𝗣𝗧 𝗖𝗛𝗔𝗟𝗟𝗘𝗡𝗚𝗘!
Project requirements are in the comments.
📌 𝗛𝗢𝗪 𝗧𝗢 𝗔𝗣𝗣𝗟𝗬
1. Choose your preferred position.
2. Read the corresponding project requirement from the comments.
3. Fill out our Google Form with your basic information and CV.
📍 𝗪𝗢𝗥𝗞 𝗗𝗘𝗧𝗔𝗜𝗟𝗦
• Working Hours: 10:00 AM – 5:00 PM
• Location: Banani, Dhaka
• Work Mode: On-site (Office)
⏳ 𝗔𝗣𝗣𝗟𝗜𝗖𝗔𝗧𝗜𝗢𝗡 𝗗𝗘𝗔𝗗𝗟𝗜𝗡𝗘
17 December 2026 | 08:00 AM
📝 𝗔𝗣𝗣𝗟𝗬 𝗛𝗘𝗥𝗘: https://forms.gle/t5fpgs6DfY79BJH47`);

  assert.equal(post.category, "job");
  assert.equal(post.fields.company, "CORECRAFT SOLUTIONS");
  assert.equal(post.fields.openPositions, "Full Stack Developer\nBackend Developer\nFrontend Developer\nApp Developer");
  assert.equal(post.fields.salaryRanges, "Full Stack Developer: ৳35,000 – ৳40,000/month\nBackend Developer: ৳30,000 – ৳35,000/month\nFrontend Developer: ৳22,000 – ৳28,000/month\nApp Developer: ৳22,000 – ৳25,000/month");
  assert.equal(post.fields.workingHours, "10:00 AM – 5:00 PM");
  assert.equal(post.fields.location, "Banani, Dhaka");
  assert.equal(post.fields.workMode, "On-site");
  assert.equal(post.fields.deadline, "17 December 2026 | 08:00 AM");
  assert.match(post.fields.howToApply, /Choose your preferred position/);
  assert.equal(post.fields.applicationLink, "https://forms.gle/t5fpgs6DfY79BJH47");
});

test("accepts only HTTPS Facebook or LinkedIn source links", () => {
  assert.equal(isSupportedPostUrl("https://www.facebook.com/groups/test/posts/123"), true);
  assert.equal(isSupportedPostUrl("https://www.linkedin.com/posts/example"), true);
  assert.equal(isSupportedPostUrl("http://www.facebook.com/post"), false);
  assert.equal(isSupportedPostUrl("https://example.com/post"), false);
});

test("rejects malformed or unsupported structured field values", () => {
  assert.equal(sanitizeFields({ title: "Role", applicationLink: "javascript:alert(1)" }, "job"), null);
});

test("private posts remain owner-only and manual edits survive visibility changes", async () => {
  const created = await send("/posts", {
    method: "POST",
    token: "owner",
    body: {
      sourceUrl: "https://www.facebook.com/groups/test/posts/123",
      sourceText,
      category: "job",
      fields: { company: "Edited Acme" },
      isPublic: false,
      completeContentConfirmed: true,
    },
  });
  assert.equal(created.status, 201);
  const post = await created.json();
  assert.equal(post.fields.company, "Edited Acme");
  assert.equal(post.isOwner, true);

  assert.equal((await send(`/posts/${post.id}`)).status, 404);
  assert.equal((await send(`/posts/${post.id}`, { token: "another-user" })).status, 404);

  const updateResponse = await send(`/posts/${post.id}`, {
    method: "PATCH",
    token: "owner",
    body: { isPublic: true },
  });
  assert.equal(updateResponse.status, 200);
  assert.equal((await updateResponse.json()).fields.company, "Edited Acme");
  assert.equal((await send(`/posts/${post.id}`)).status, 200);

});

test("deletes only posts owned by the authenticated user", async () => {
  const created = await send("/posts", {
    method: "POST",
    token: "owner",
    body: {
      sourceUrl: "https://www.facebook.com/groups/test/posts/456",
      sourceText,
      category: "job",
      fields: {},
      isPublic: true,
      completeContentConfirmed: true,
    },
  });
  const post = await created.json();

  assert.equal((await send(`/posts/${post.id}`, { method: "DELETE" })).status, 401);
  assert.equal((await send(`/posts/${post.id}`, { method: "DELETE", token: "another-user" })).status, 404);
  assert.equal((await send(`/posts/${post.id}`, { method: "DELETE", token: "owner" })).status, 204);
  assert.equal((await send(`/posts/${post.id}`)).status, 404);
});
