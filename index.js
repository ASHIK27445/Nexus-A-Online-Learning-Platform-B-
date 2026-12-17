const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const express = require('express')
const cors = require('cors')
const { createPostCollectionRouter } = require('./postCollectionRoutes')
const { initializeFirebaseAdminAuth } = require('./postCollectionFirebaseAdmin')
require('dotenv').config()

const port = 3000

//WCLQMbi9EB6y6CGM

const app = express()
app.use(cors())
app.use(express.json())


const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.md2layq.mongodb.net/?appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {

    // await client.connect();

    //database creation
    const database = client.db('courseServices')
    const postCollectionDatabase = client.db('postCollectionServices')
    const courseServices = database.collection('courses')
    const enrollServices = database.collection('enroll')
    const postCollectionPosts = postCollectionDatabase.collection('posts')
    
    //get method
    app.get('/course/popular', async(req, res)=>{
      const result = await courseServices.find({ courseType: "popular" }).toArray()
      res.send(result)
    })

    app.get('/allCourses', async(req, res)=>{
      const result = await courseServices.find().toArray()
      res.send(result)
    })

    app.get('/myCourses/:email', async(req, res)=>{
      const email = req.params.email
      const result = await courseServices.find({
        "instructor.email": email
      }).toArray()
      res.send(result)
    })
    app.get('/myCourse/:id', async(req, res)=>{
      const {id} = req.params
      const query = {_id: new ObjectId(id)}
      const result = await courseServices.findOne(query)
      res.send(result)
    })

    app.get('/course/:id', async(req, res)=>{
      const {id} = req.params
      const query = {_id: new ObjectId(id)}
      const result = await courseServices.findOne(query)
      res.send(result)
    })

    app.get('/enroll/check', async(req, res)=>{
      const {email, courseID} = req.query
      if (!email || !courseID) {
        return res.status(400).json({ enrolled: false });
      }

      const user = await enrollServices.findOne({
        email,
        "course._id":courseID
      })

      if(user){
        return res.json({enrolled: true})
      }
      res.json({enrolled: false})
    })

    app.get('/myenroll/:email', async(req, res)=>{
        const {email} = req.params
        const result = await enrollServices.findOne({email})
        res.status(200).send(result)
    })

    app.get('/topInstructors', async(req, res)=>{
      const result = await courseServices.find().toArray()
      res.send(result)
    })
    //post method
    app.post('/dashboard/addCourse', async(req, res)=>{
        const data = req.body
        const date = new Date()
        data.createdAt = date
        const result = await courseServices.insertOne(data)
        res.send(result)
    })

    app.post('/enroll', async(req, res)=>{
      const {email, course} = req.body
      if(!email || !course?._id){
        return res.status(400).json({message: "Email and Course ID required" })
      }

      const existingUser = await enrollServices.findOne({email})

      if(existingUser){
        const alreadyEnrolled = existingUser.course.find(
          c => c._id.toString() === course._id
        )
        if (alreadyEnrolled) {
          return res.status(409).send({ message: "Already enrolled" });
        }

        const result = await enrollServices.updateOne(
          {email},
          {
            $push:{
              course:{
                ...course,
                enrollAt: new Date()
              }
            }
          }
        )
        return res.send(result)
      }

      const newEnrollment = {
        email, 
        course:[{
          ...course,
          enrollAt: new Date()
        }]
      }
      const result = await enrollServices.insertOne(newEnrollment)
      res.status(200).send(result)

    })

    //put/update method
    app.put('/updatedCourse/:id', async(req, res)=>{
      const data = req.body
      const {id} = req.params
      const query = {_id: new ObjectId(id)}
      const updateCourse = {
        $set:data
      }
      const result = await courseServices.updateOne(query, updateCourse)
      res.send(result)
    })


    //delete method
    app.delete('/delete/:id', async(req, res)=>{
      const {id}= req.params
      const query = {_id: new ObjectId(id)}
      const result = await courseServices.deleteOne(query)
      res.send(result)
    })

    let postCollectionAuth = null
    try {
      postCollectionAuth = initializeFirebaseAdminAuth()
    } catch (error) {
      console.error('Post Collection Firebase Admin configuration error:', error.message)
    }

    app.use('/post-collection', createPostCollectionRouter({
      posts: postCollectionPosts,
      firebaseAuth: postCollectionAuth
    }))

    await Promise.all([
      postCollectionPosts.createIndex({isPublic: 1, category: 1, createdAt: -1}),
      postCollectionPosts.createIndex({uid: 1, updatedAt: -1})
    ])

    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {

    //await client.close();
  }
}
run().catch(console.dir);


app.get('/', (req, res)=>{
    res.send("Hello there!!!!")
})

app.listen(port, ()=>{
    console.log(`App is running on the port ${port}`)
})