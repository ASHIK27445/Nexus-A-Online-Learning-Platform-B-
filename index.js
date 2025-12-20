const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const express = require('express')
const cors = require('cors')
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

    await client.connect();

    //database creation
    const database = client.db('courseServices')
    const courseServices = database.collection('courses')
    const enrollServices = database.collection('enroll')
    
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
      console.log(data)
    })


    //delete method
    app.delete('/delete/:id', async(req, res)=>{
      const {id}= req.params
      const query = {_id: new ObjectId(id)}
      const result = await courseServices.deleteOne(query)
      res.send(result)
    })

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