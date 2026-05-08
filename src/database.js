const mongoose = require('mongoose');

mongoose.set('strictQuery', false);

const uri = 'mongodb://ut_user:ut_password  @64.227.178.86:27017/utkrusht?authSource=utkrusht';

async function connect() {
  try {
    await mongoose.connect(uri, {
      autoIndex: true,
      maxPoolSize: 10
    });
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
  }
}

connect();

module.exports = mongoose;
