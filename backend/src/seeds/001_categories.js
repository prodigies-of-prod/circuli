exports.seed = async function(knex) {
  // Deletes ALL existing entries
  await knex('categories').del();
  
  // Inserts seed entries
  return await knex('categories').insert([
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Electronics',
      slug: 'electronics',
      icon: '📱',
      description: 'Electronic devices and gadgets',
      is_active: true
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Tools',
      slug: 'tools',
      icon: '🔧',
      description: 'Hand tools and power tools',
      is_active: true
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Photography',
      slug: 'photography',
      icon: '📷',
      description: 'Cameras, lenses, and photography equipment',
      is_active: true
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Sports & Fitness',
      slug: 'sports-fitness',
      icon: '⚽',
      description: 'Sports equipment and fitness gear',
      is_active: true
    },
    {
      id: knex.raw('gen_random_uuid()'),
      name: 'Home & Garden',
      slug: 'home-garden',
      icon: '🏠',
      description: 'Home improvement and gardening tools',
      is_active: true
    }
  ]);
};
