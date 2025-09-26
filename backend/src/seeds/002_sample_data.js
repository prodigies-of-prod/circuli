const bcrypt = require('bcryptjs');

exports.seed = async function(knex) {
  // Get category IDs
  const categories = await knex('categories').select('id', 'slug');
  const categoryMap = {};
  categories.forEach(cat => {
    categoryMap[cat.slug] = cat.id;
  });

  // Create sample users
  const password_hash = await bcrypt.hash('password123', 12);
  
  const users = await knex('users').insert([
    {
      id: knex.raw('gen_random_uuid()'),
      email: 'rahul.kumar@example.com',
      password_hash,
      first_name: 'Rahul',
      last_name: 'Kumar',
      phone: '+91-9876543210',
      is_verified: true,
      is_active: true
    },
    {
      id: knex.raw('gen_random_uuid()'),
      email: 'priya.singh@example.com',
      password_hash,
      first_name: 'Priya',
      last_name: 'Singh',
      phone: '+91-9876543211',
      is_verified: true,
      is_active: true
    },
    {
      id: knex.raw('gen_random_uuid()'),
      email: 'arjun.patel@example.com',
      password_hash,
      first_name: 'Arjun',
      last_name: 'Patel',
      phone: '+91-9876543212',
      is_verified: true,
      is_active: true
    }
  ]).returning('*');

  // Create sample products
  const products = await knex('products').insert([
    {
      id: knex.raw('gen_random_uuid()'),
      owner_id: users[0].id,
      category_id: categoryMap['photography'],
      name: 'Canon EOS R5 Camera',
      description: 'Professional full-frame mirrorless camera perfect for photography and videography. Features 45MP sensor, 8K video recording, and excellent low-light performance.',
      daily_rate: 850.00,
      security_deposit: 5000.00,
      condition: 'excellent',
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1606983340126-99ab4feaa64a?w=400&h=300&fit=crop',
        'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=400&h=300&fit=crop'
      ]),
      specifications: JSON.stringify({
        sensor: '45MP Full-Frame CMOS',
        video: '8K Video Recording',
        autofocus: 'Dual Pixel CMOS AF II',
        stabilization: '5-Axis In-Body Stabilization',
        weather: 'Weather Sealed Body'
      }),
      location: JSON.stringify({
        address: 'MG Road, Bengaluru',
        city: 'Bengaluru',
        state: 'Karnataka',
        coordinates: { lat: 12.9716, lng: 77.5946 }
      }),
      latitude: 12.9716,
      longitude: 77.5946,
      is_available: true,
      is_featured: true,
      rating: 4.8,
      review_count: 52
    },
    {
      id: knex.raw('gen_random_uuid()'),
      owner_id: users[1].id,
      category_id: categoryMap['tools'],
      name: 'Bosch Professional Drill',
      description: 'Heavy-duty professional drill perfect for construction and DIY projects. Features powerful motor and durable construction.',
      daily_rate: 200.00,
      security_deposit: 1000.00,
      condition: 'good',
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1572981779307-38b8cabb2407?w=400&h=300&fit=crop'
      ]),
      specifications: JSON.stringify({
        power: '18V Lithium-Ion',
        chuck: '13mm Keyless Chuck',
        speed: '0-2000 RPM',
        torque: '65 Nm',
        battery: '4.0Ah Battery Included'
      }),
      location: JSON.stringify({
        address: 'Koramangala, Bengaluru',
        city: 'Bengaluru',
        state: 'Karnataka',
        coordinates: { lat: 12.9352, lng: 77.6245 }
      }),
      latitude: 12.9352,
      longitude: 77.6245,
      is_available: true,
      is_featured: true,
      rating: 4.6,
      review_count: 28
    },
    {
      id: knex.raw('gen_random_uuid()'),
      owner_id: users[2].id,
      category_id: categoryMap['photography'],
      name: 'Sony FE 24-70mm Lens',
      description: 'Professional zoom lens with excellent image quality and fast autofocus. Perfect for portraits and general photography.',
      daily_rate: 600.00,
      security_deposit: 5000.00,
      condition: 'excellent',
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1606983340126-99ab4feaa64a?w=400&h=300&fit=crop'
      ]),
      specifications: JSON.stringify({
        focal_length: '24-70mm',
        aperture: 'f/2.8',
        mount: 'Sony E-mount',
        weight: '886g',
        filter_size: '82mm'
      }),
      location: JSON.stringify({
        address: 'Whitefield, Bengaluru',
        city: 'Bengaluru',
        state: 'Karnataka',
        coordinates: { lat: 12.9698, lng: 77.7500 }
      }),
      latitude: 12.9698,
      longitude: 77.7500,
      is_available: true,
      is_featured: false,
      rating: 4.7,
      review_count: 15
    },
    {
      id: knex.raw('gen_random_uuid()'),
      owner_id: users[0].id,
      category_id: categoryMap['electronics'],
      name: 'PlayStation 5',
      description: 'Next-generation gaming console with ultra-fast SSD and immersive gaming experience.',
      daily_rate: 400.00,
      security_deposit: 15000.00,
      condition: 'excellent',
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?w=400&h=300&fit=crop'
      ]),
      specifications: JSON.stringify({
        storage: '825GB SSD',
        cpu: 'AMD Zen 2',
        gpu: 'AMD RDNA 2',
        memory: '16GB GDDR6',
        output: '4K 120fps'
      }),
      location: JSON.stringify({
        address: 'Indiranagar, Bengaluru',
        city: 'Bengaluru',
        state: 'Karnataka',
        coordinates: { lat: 12.9719, lng: 77.6412 }
      }),
      latitude: 12.9719,
      longitude: 77.6412,
      is_available: true,
      is_featured: false,
      rating: 4.9,
      review_count: 8
    }
  ]).returning('*');

  console.log('✅ Sample data seeded successfully');
};
