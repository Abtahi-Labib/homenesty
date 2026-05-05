const express = require('express');
const router = express.Router();
const Property = require('../models/Property');
const { protect } = require('../middleware/auth');

// In-memory store for demo (when MongoDB is not connected)
let demoProperties = [
  {
    _id: 'demo1',
    title: 'Spacious 3-Room Flat in Mirpur',
    location: 'Mirpur-10, Dhaka',
    rent: 18000,
    rooms: 3,
    category: 'family',
    description: 'Beautiful family apartment with modern amenities. Close to Mirpur-10 metro station, shopping malls, schools, and hospitals. Gas, water, and security included.',
    landlordName: 'Karim Ahmed',
    landlordPhone: '01711234567',
    landlordEmail: 'karim@example.com',
    mapLink: 'https://maps.google.com',
    status: 'available',
    createdAt: new Date()
  },
  {
    _id: 'demo2',
    title: 'Student Hostel Room in Farmgate',
    location: 'Farmgate, Dhaka',
    rent: 5500,
    rooms: 1,
    category: 'student',
    description: 'Comfortable single room ideal for university students. Walking distance from major universities. Wi-Fi, electricity, and water included. Common kitchen available.',
    landlordName: 'Rina Begum',
    landlordPhone: '01812345678',
    landlordEmail: 'rina@example.com',
    mapLink: 'https://maps.google.com',
    status: 'available',
    createdAt: new Date()
  },
  {
    _id: 'demo3',
    title: 'Bachelor Flat in Banani',
    location: 'Banani DOHS, Dhaka',
    rent: 22000,
    rooms: 2,
    category: 'bachelor',
    description: 'Modern 2-bed flat in Banani DOHS. Fully furnished option available. Quiet environment, 24/7 security, parking available. Close to corporate offices.',
    landlordName: 'Tarek Hossain',
    landlordPhone: '01912345678',
    landlordEmail: 'tarek@example.com',
    mapLink: 'https://maps.google.com',
    status: 'available',
    createdAt: new Date()
  },
  {
    _id: 'demo4',
    title: 'Job Holder Flat in Motijheel',
    location: 'Motijheel, Dhaka',
    rent: 12000,
    rooms: 2,
    category: 'jobholder',
    description: 'Ideal for working professionals. Located in the heart of Dhaka\'s business district. AC rooms, generator backup, elevator. Close to banks and corporate offices.',
    landlordName: 'Shahida Khanam',
    landlordPhone: '01611234567',
    landlordEmail: 'shahida@example.com',
    mapLink: 'https://maps.google.com',
    status: 'available',
    createdAt: new Date()
  },
  {
    _id: 'demo5',
    title: 'Family Duplex in Uttara',
    location: 'Uttara Sector 7, Dhaka',
    rent: 35000,
    rooms: 4,
    category: 'family',
    description: 'Luxurious duplex for large families. Rooftop access, garden, parking for 2 cars. Gated community with 24/7 guard. Near Uttara schools and hospitals.',
    landlordName: 'Anwar Islam',
    landlordPhone: '01511234567',
    landlordEmail: 'anwar@example.com',
    mapLink: 'https://maps.google.com',
    status: 'available',
    createdAt: new Date()
  },
  {
    _id: 'demo6',
    title: 'Student Mess in Nilkhet',
    location: 'Nilkhet, Dhaka',
    rent: 4000,
    rooms: 1,
    category: 'student',
    description: 'Affordable mess accommodation for DU/BUET students. Walking distance to Dhaka University. Canteen available. Electricity and water included in rent.',
    landlordName: 'Habib Rahman',
    landlordPhone: '01411234567',
    landlordEmail: 'habib@example.com',
    mapLink: 'https://maps.google.com',
    status: 'available',
    createdAt: new Date()
  }
];

const isMongoConnected = () => {
  const mongoose = require('mongoose');
  return mongoose.connection.readyState === 1;
};

// GET /api/properties — list all with filters
router.get('/', async (req, res) => {
  try {
    const { category, search, page = 1, limit = 20 } = req.query;

    if (!isMongoConnected()) {
      // Demo mode
      let results = [...demoProperties];
      if (category && category !== 'all') {
        results = results.filter(p => p.category === category);
      }
      if (search) {
        const q = search.toLowerCase();
        results = results.filter(p =>
          p.title.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          (p.description && p.description.toLowerCase().includes(q))
        );
      }
      return res.json({ success: true, count: results.length, properties: results });
    }

    const query = { status: 'available' };
    if (category && category !== 'all') query.category = category;
    if (search) query.$text = { $search: search };

    const properties = await Property.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const count = await Property.countDocuments(query);

    res.json({ success: true, count, properties });
  } catch (err) {
    console.error('Get properties error:', err);
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// GET /api/properties/:id
router.get('/:id', async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const prop = demoProperties.find(p => p._id === req.params.id);
      if (!prop) return res.status(404).json({ success: false, message: 'Property not found.' });
      return res.json({ success: true, property: prop });
    }

    const property = await Property.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true }
    );
    if (!property) return res.status(404).json({ success: false, message: 'Property not found.' });
    res.json({ success: true, property });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// POST /api/properties — create new listing
router.post('/', async (req, res) => {
  try {
    const { title, location, rent, rooms, category, description, landlordName, landlordPhone, landlordEmail, mapLink } = req.body;

    if (!title || !location || !rent || !category || !landlordName || !landlordPhone) {
      return res.status(400).json({ success: false, message: 'Please fill all required fields.' });
    }

    if (!isMongoConnected()) {
      // Demo mode — add to in-memory store
      const newProp = {
        _id: 'demo' + Date.now(),
        title, location, rent: Number(rent), rooms: Number(rooms) || 1,
        category, description, landlordName, landlordPhone, landlordEmail, mapLink,
        status: 'available', createdAt: new Date()
      };
      demoProperties.unshift(newProp);
      return res.status(201).json({ success: true, message: 'Property listed successfully!', property: newProp });
    }

    const property = await Property.create({
      title, location, rent, rooms, category, description,
      landlordName, landlordPhone, landlordEmail, mapLink,
      owner: req.user ? req.user._id : undefined
    });

    res.status(201).json({ success: true, message: 'Property listed successfully!', property });
  } catch (err) {
    console.error('Create property error:', err);
    res.status(500).json({ success: false, message: 'Server error. Please try again.' });
  }
});

// PUT /api/properties/:id
router.put('/:id', protect, async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const idx = demoProperties.findIndex(p => p._id === req.params.id);
      if (idx === -1) return res.status(404).json({ success: false, message: 'Not found.' });
      demoProperties[idx] = { ...demoProperties[idx], ...req.body };
      return res.json({ success: true, property: demoProperties[idx] });
    }

    const property = await Property.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!property) return res.status(404).json({ success: false, message: 'Property not found.' });
    res.json({ success: true, property });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// DELETE /api/properties/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    if (!isMongoConnected()) {
      demoProperties = demoProperties.filter(p => p._id !== req.params.id);
      return res.json({ success: true, message: 'Property deleted.' });
    }

    await Property.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Property deleted successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

module.exports = router;