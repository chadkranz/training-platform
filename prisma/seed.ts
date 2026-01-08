import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create demo user
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@stratum.training' },
    update: {},
    create: {
      email: 'demo@stratum.training',
      displayName: 'Demo Pilot',
      provider: 'basic',
      // Password: StratumDemo123 (hashed)
      passwordHash: '$2b$10$K7L1OJ45/4Y2nIvhRVpCe.FSmhDdWoXehVzJptJ/op0lLVa/Q3G2u'
    }
  });
  console.log({ demoUser });

  // Create default aircraft profiles
  const aircraftProfiles = [
    {
      aircraftType: 'SR22',
      displayName: 'Cirrus SR22',
      vSpeeds: JSON.stringify({
        takeoff: { Vs: 60, Vx: 75, Vy: 85, Vr: 70 },
        approach: { Vref: 85, Vapp: 80, Va: 100 }
      }),
      flapPositions: JSON.stringify([
        { position: 0, speed: 110 },
        { position: 1, speed: 100 },
        { position: 2, speed: 90 },
        { position: 3, speed: 85 }
      ]),
      approachSpeeds: JSON.stringify({
        final: 85,
        shortFinal: 80,
        goAround: 85
      }),
      weights: JSON.stringify({
        empty: 3400,
        maxTakeoff: 4000,
        usefulLoad: 600
      }),
      performance: JSON.stringify({
        cruiseSpeed: 180,
        cruiseAltitude: 15000,
        range: 1000
      })
    },
    {
      aircraftType: 'C172',
      displayName: 'Cessna 172 Skyhawk',
      vSpeeds: JSON.stringify({
        takeoff: { Vs: 40, Vx: 55, Vy: 65, Vr: 50 },
        approach: { Vref: 65, Vapp: 60, Va: 85 }
      }),
      flapPositions: JSON.stringify([
        { position: 0, speed: 85 },
        { position: 1, speed: 80 },
        { position: 2, speed: 70 },
        { position: 3, speed: 65 }
      ]),
      approachSpeeds: JSON.stringify({
        final: 65,
        shortFinal: 60,
        goAround: 65
      }),
      weights: JSON.stringify({
        empty: 1600,
        maxTakeoff: 2550,
        usefulLoad: 950
      }),
      performance: JSON.stringify({
        cruiseSpeed: 120,
        cruiseAltitude: 10000,
        range: 600
      })
    }
  ];

  for (const profile of aircraftProfiles) {
    await prisma.aircraftProfile.upsert({
      where: { aircraftType: profile.aircraftType },
      update: {},
      create: profile
    });
  }
  console.log(`✅ Created ${aircraftProfiles.length} aircraft profiles`);

  // Create sample scenarios
  const scenarios = [
    {
      id: 'ktys-short-final-05r',
      name: 'KTYS Runway 5R Short Final',
      category: 'landing',
      description: 'Practice short final approach to runway 5R at Knoxville with focus on stabilized approach criteria.',
      content: JSON.stringify({
        aircraft: 'SR22',
        airport: 'KTYS',
        runway: '05R',
        initialPosition: {
          latitude: 35.82,
          longitude: -83.98,
          altitude: 3000,
          heading: 50
        },
        parameters: {
          targetAirspeed: 85,
          targetAltitude: 2000,
          glideslope: 3
        }
      }),
      isPublished: true
    },
    {
      id: 'landing-practice',
      name: 'Basic Landing Practice',
      category: 'landing',
      description: 'Fundamental landing practice for circuit training.',
      content: JSON.stringify({
        aircraft: 'SR22',
        airport: 'KTYS',
        runway: '05L',
        initialPosition: {
          latitude: 35.82,
          longitude: -83.97,
          altitude: 2500,
          heading: 50
        },
        parameters: {
          targetAirspeed: 80,
          targetAltitude: 1500,
          glideslope: 3
        }
      }),
      isPublished: true
    }
  ];

  for (const scenario of scenarios) {
    await prisma.scenario.upsert({
      where: { id: scenario.id },
      update: {},
      create: scenario
    });
  }
  console.log(`✅ Created ${scenarios.length} scenarios`);

  console.log('🌱 Database seed completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
