const mongoose = require('mongoose');

const propertySchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Property title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  location: {
    type: String,
    required: [true, 'Location is required'],
    trim: true
  },
  rent: {
    type: Number,
    required: [true, 'Monthly rent is required'],
    min: [0, 'Rent cannot be negative']
  },
  rooms: {
    type: Number,
    min: [1, 'Must have at least 1 room'],
    default: 1
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: ['student', 'family', 'bachelor', 'jobholder']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  landlordName: {
    type: String,
    required: [true, 'Landlord name is required'],
    trim: true
  },
  landlordPhone: {
    type: String,
    required: [true, 'Landlord phone is required'],
    trim: true
  },
  landlordEmail: {
    type: String,
    trim: true,
    lowercase: true
  },
  mapLink: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    enum: ['available', 'rented', 'pending'],
    default: 'available'
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  views: {
    type: Number,
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Text index for search
propertySchema.index({ title: 'text', location: 'text', description: 'text' });

module.exports = mongoose.model('Property', propertySchema);