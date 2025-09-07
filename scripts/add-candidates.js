const { executeQuery } = require('./lib/db');

async function addSampleCandidates() {
  const candidates = [
    {
      id: 'candidate-react-1',
      name: 'John Smith',
      email: 'john.smith@example.com',
      phone: '+1-555-0101',
      location: 'San Francisco, CA',
      skills: JSON.stringify(['React', 'TypeScript', 'Node.js', 'AWS']),
      experience_years: 5,
      tenant_id: 'tenant_1755800890439'
    },
    {
      id: 'candidate-react-2',
      name: 'Sarah Johnson',
      email: 'sarah.johnson@example.com',
      phone: '+1-555-0102',
      location: 'New York, NY',
      skills: JSON.stringify(['React', 'Python', 'Django', 'PostgreSQL']),
      experience_years: 3,
      tenant_id: 'tenant_1755800890439'
    },
    {
      id: 'candidate-frontend-1',
      name: 'Mike Chen',
      email: 'mike.chen@example.com', 
      phone: '+1-555-0103',
      location: 'Seattle, WA',
      skills: JSON.stringify(['Vue.js', 'JavaScript', 'MongoDB', 'Express']),
      experience_years: 4,
      tenant_id: 'tenant_1755800890439'
    },
    {
      id: 'candidate-frontend-2',
      name: 'Emily Davis',
      email: 'emily.davis@example.com',
      phone: '+1-555-0104', 
      location: 'Austin, TX',
      skills: JSON.stringify(['Angular', 'TypeScript', 'Java', 'Spring Boot']),
      experience_years: 6,
      tenant_id: 'tenant_1755800890439'
    },
    {
      id: 'candidate-react-3',
      name: 'Alex Rodriguez',
      email: 'alex.rodriguez@example.com',
      phone: '+1-555-0105',
      location: 'Los Angeles, CA',
      skills: JSON.stringify(['React', 'Next.js', 'GraphQL', 'Docker']),
      experience_years: 7,
      tenant_id: 'tenant_1755800890439'
    }
  ];

  try {
    for (const candidate of candidates) {
      const query = `
        INSERT INTO candidates (
          id, name, email, phone, location, skills, experience_years, 
          tenant_id, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          email = EXCLUDED.email,
          phone = EXCLUDED.phone,
          location = EXCLUDED.location,
          skills = EXCLUDED.skills,
          experience_years = EXCLUDED.experience_years,
          updated_at = NOW()
      `;

      const params = [
        candidate.id,
        candidate.name,
        candidate.email,
        candidate.phone,
        candidate.location,
        candidate.skills,
        candidate.experience_years,
        candidate.tenant_id
      ];

      await executeQuery(query, params);
      console.log(`✅ Added candidate: ${candidate.name}`);
    }

    console.log('🎉 All sample candidates added successfully!');
  } catch (error) {
    console.error('❌ Error adding candidates:', error);
  }
}

if (require.main === module) {
  addSampleCandidates().then(() => {
    process.exit(0);
  }).catch(error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { addSampleCandidates };