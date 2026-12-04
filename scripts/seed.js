import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { faker } from '@faker-js/faker';
import {
  loadEnvFiles,
  parseSafeMongoTarget,
  UserModel,
  ActivityModel,
  TeamModel,
  RegistrationModel,
} from './_db.js';

faker.seed(42);

const CATEGORY_META = [
  { slug: 'sports', label: 'Sports', emoji: '🏐', banner: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?w=800&auto=format&fit=crop&q=80' },
  { slug: 'hackathons', label: 'Hackathons', emoji: '💻', banner: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=800&auto=format&fit=crop&q=80' },
  { slug: 'workshops', label: 'Workshops', emoji: '🛠️', banner: 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?w=800&auto=format&fit=crop&q=80' },
  { slug: 'gaming', label: 'Gaming', emoji: '🎲', banner: 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?w=800&auto=format&fit=crop&q=80' },
  { slug: 'study-groups', label: 'Study Groups', emoji: '📚', banner: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800&auto=format&fit=crop&q=80' },
  { slug: 'cultural', label: 'Cultural', emoji: '🎨', banner: 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?w=800&auto=format&fit=crop&q=80' },
  { slug: 'trips', label: 'Trips', emoji: '🥾', banner: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&auto=format&fit=crop&q=80' },
  { slug: 'social', label: 'Social', emoji: '☕', banner: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=800&auto=format&fit=crop&q=80' },
  { slug: 'career', label: 'Career', emoji: '🚀', banner: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=800&auto=format&fit=crop&q=80' },
];

const BAY_AREA_VENUES = [
  { name: 'Ocean Beach, San Francisco', address: 'Great Hwy & Fulton St, San Francisco, CA', lat: 37.7719, lng: -122.5113 },
  { name: 'SF Innovation Hub, SoMa', address: '500 Howard St, San Francisco, CA', lat: 37.7891, lng: -122.3982 },
  { name: 'Gamescape & Mission Loft', address: '333 Divisadero St, San Francisco, CA', lat: 37.7725, lng: -122.4372 },
  { name: 'Clayroom Dogpatch Studio', address: '2295 3rd St, San Francisco, CA', lat: 37.7613, lng: -122.3882 },
  { name: 'Golden Gate Park Conservatory', address: '100 John F Kennedy Dr, San Francisco, CA', lat: 37.7726, lng: -122.4601 },
  { name: 'Crissy Field East Beach', address: '1199 E Beach, San Francisco, CA', lat: 37.8044, lng: -122.4648 },
  { name: 'Ferry Building Promenade', address: '1 Ferry Building, San Francisco, CA', lat: 37.7955, lng: -122.3937 },
  { name: 'Presidio Tunnel Tops', address: '210 Lincoln Blvd, San Francisco, CA', lat: 37.8015, lng: -122.4581 },
  { name: 'Lake Merritt Amphitheater', address: '12th St & 1st Ave, Oakland, CA', lat: 37.8007, lng: -122.2588 },
  { name: 'Marin Headlands Visitor Center', address: '948 Fort Barry, Sausalito, CA', lat: 37.8324, lng: -122.5312 },
];

const AVATARS = [
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=200&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=200&auto=format&fit=crop&q=80',
];

async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

function addDaysIso(baseDate, daysOffset, hourUtc = 18) {
  const d = new Date(baseDate.getTime() + daysOffset * 24 * 60 * 60 * 1000);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d.toISOString();
}

async function upsertUser(userData) {
  return UserModel.findOneAndUpdate(
    { email: userData.email.toLowerCase() },
    { $set: userData },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
}

async function seed() {
  const args = new Set(process.argv.slice(2));
  const isLocalAllowed = args.has('--local');
  const isReset = args.has('--reset');
  const isConfirmed = args.has('--confirm');

  if (isReset && !isConfirmed) {
    console.error('[seed] Refusing to reset database without --confirm flag.');
    process.exit(1);
  }

  loadEnvFiles();
  const uri = process.env.MONGODB_URI;
  const target = parseSafeMongoTarget(uri);

  if (target.isLocal && !isLocalAllowed) {
    console.error(
      `[seed] Refusing to run against local MongoDB (${target.host}). Pass --local to allow local seeding.`,
    );
    process.exit(1);
  }

  console.log(`[seed] Target host: ${target.host}, database: ${target.dbName}`);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log('[seed] Connected to MongoDB.');

  if (isReset && isConfirmed) {
    console.log('[seed] --reset --confirm specified: clearing collections...');
    await Promise.all([
      UserModel.deleteMany({}),
      ActivityModel.deleteMany({}),
      TeamModel.deleteMany({}),
      RegistrationModel.deleteMany({}),
    ]);
  }

  // ── 1. Users (3 Quick Demo Logins + 6 Organizers + 6 Participants = 15 users) ──
  const [adminHash, hostHash, userHash] = await Promise.all([
    hashPassword('AdminPass123!'),
    hashPassword('HostPass123!'),
    hashPassword('UserPass123!'),
  ]);

  const demoAdmin = await upsertUser({
    name: 'GatherGrid Platform Admin',
    email: 'admin@gathergrid.com',
    passwordHash: adminHash,
    role: 'admin',
    isVerified: true,
    bio: 'Lead system administrator and trust & safety officer.',
    avatarUrl: AVATARS[2],
    interests: ['governance', 'community', 'safety'],
    homeLocation: { name: 'SoMa, San Francisco', lat: 37.7785, lng: -122.4056 },
    defaultRadiusKm: 50,
  });

  const sarahOrganizer = await upsertUser({
    name: 'Sarah Jenkins',
    email: 'host.sarah@bayareaoutdoors.com',
    passwordHash: hostHash,
    role: 'organizer',
    isVerified: true,
    organizationName: 'Bay Area Outdoor Club',
    bio: 'Leading outdoor adventures, beach volleyball, and coastal hiking expeditions across San Francisco and Marin County since 2021.',
    avatarUrl: AVATARS[1],
    interests: ['sports', 'trips', 'social'],
    homeLocation: { name: 'Marina District, San Francisco', lat: 37.8037, lng: -122.4368 },
    defaultRadiusKm: 35,
  });

  const jordanParticipant = await upsertUser({
    name: 'Jordan Taylor',
    email: 'participant@gathergrid.com',
    passwordHash: userHash,
    role: 'participant',
    isVerified: true,
    bio: 'Avid weekend hiker and software engineer exploring the San Francisco Bay Area.',
    avatarUrl: AVATARS[0],
    interests: ['sports', 'hackathons', 'gaming', 'trips'],
    homeLocation: { name: 'Mission District, San Francisco', lat: 37.7599, lng: -122.4148 },
    defaultRadiusKm: 25,
  });

  const extraOrganizerSpecs = [
    { name: 'Alex Chen', email: 'alex@sfhack.io', org: 'SF Tech & Hackathons', bio: 'Civic tech & open-source AI hackathon organizer in SoMa.', interests: ['hackathons', 'career'] },
    { name: 'Marcus Vance', email: 'marcus@missiongames.org', org: 'Mission Board Game Guild', bio: 'Weekly tabletop socials and strategy board game nights.', interests: ['gaming', 'social'] },
    { name: 'Elena Rostova', email: 'elena@craftworkssf.com', org: 'SF Artisan Workshops', bio: 'Ceramics and hands-on craft workshops in Dogpatch.', interests: ['workshops', 'cultural'] },
    { name: 'Devon Brooks', email: 'devon@baystudyhub.org', org: 'Bay Study Collective', bio: 'Peer study groups for ML, systems design, and languages.', interests: ['study-groups', 'career'] },
    { name: 'Priya Nair', email: 'priya@culturecrawl.sf', org: 'SF Cultural Walks', bio: 'Curated gallery crawls, jazz nights, and neighborhood history.', interests: ['cultural', 'social'] },
    { name: 'Mateo Rivera', email: 'mateo@foundersbay.co', org: 'Bay Career & Founders', bio: 'Product teardowns, founder coffee chats, and career salons.', interests: ['career', 'social'] },
  ];

  const organizers = [sarahOrganizer];
  for (let i = 0; i < extraOrganizerSpecs.length; i++) {
    const spec = extraOrganizerSpecs[i];
    const venue = BAY_AREA_VENUES[(i + 1) % BAY_AREA_VENUES.length];
    const org = await upsertUser({
      name: spec.name,
      email: spec.email,
      passwordHash: hostHash,
      role: 'organizer',
      isVerified: true,
      organizationName: spec.org,
      bio: spec.bio,
      avatarUrl: AVATARS[(i + 3) % AVATARS.length],
      interests: spec.interests,
      homeLocation: { name: venue.name, lat: venue.lat, lng: venue.lng },
      defaultRadiusKm: 30,
    });
    organizers.push(org);
  }

  const participants = [jordanParticipant];
  for (let i = 0; i < 6; i++) {
    const first = faker.person.firstName();
    const last = faker.person.lastName();
    const venue = BAY_AREA_VENUES[(i + 2) % BAY_AREA_VENUES.length];
    const p = await upsertUser({
      name: `${first} ${last}`,
      email: `member${i + 1}@gathergrid.test`,
      passwordHash: userHash,
      role: 'participant',
      isVerified: true,
      bio: faker.person.bio(),
      avatarUrl: AVATARS[(i + 2) % AVATARS.length],
      interests: faker.helpers.arrayElements(
        CATEGORY_META.map((c) => c.slug),
        { min: 2, max: 4 },
      ),
      homeLocation: { name: venue.name, lat: venue.lat, lng: venue.lng },
      defaultRadiusKm: faker.number.int({ min: 15, max: 40 }),
    });
    participants.push(p);
  }

  // ── 2. Activities (30 events across all 9 categories over next 60 days + 4 past) ──
  const now = new Date();
  const curatedEventTitles = [
    ['Sunset Beach Volleyball & Bonfire', 'sports', 0, false, 'Free', 'instant'],
    ['Golden Gate Park 7km Trail Run', 'sports', 0, false, 'Free', 'instant'],
    ['Bay Area 3v3 Beach Volleyball Showdown', 'sports', 0, true, '$15 per team', 'approval'],
    ['Marin Headlands Coastal Ridge Hike', 'trips', 0, false, 'Free', 'instant'],
    ['Point Reyes Kayaking & Picnic Trip', 'trips', 0, false, '$25', 'approval'],
    ['Crissy Field Sunrise Paddle & Coffee', 'social', 0, false, 'Free', 'instant'],
    ['Presidio Tunnel Tops Sunset Social', 'social', 0, false, 'Free', 'instant'],
    ['Autumn Hackathon: AI for Civic Good', 'hackathons', 1, true, 'Free', 'approval'],
    ['Climate Tech Weekend Build Sprint', 'hackathons', 1, true, 'Free', 'instant'],
    ['Open-Source Agents Micro-Hack', 'hackathons', 1, true, '$10', 'instant'],
    ['Strategy Board Game & Eurogame Night', 'gaming', 2, false, '$5', 'instant'],
    ['Indie Game Jam 48-Hour Online Sprint', 'gaming', 2, true, 'Free', 'instant'],
    ['Catan & Wingspan Mission Tournament', 'gaming', 2, false, '$10', 'approval'],
    ['Wheel Throwing Pottery Workshop', 'workshops', 3, false, '$45', 'approval'],
    ['Stained Glass & Solder Studio Lab', 'workshops', 3, false, '$35', 'approval'],
    ['WebGPU & Shaders Live Masterclass', 'workshops', 1, false, 'Free', 'instant'],
    ['Distributed Systems Paper Reading Club', 'study-groups', 4, false, 'Free', 'instant'],
    ['Spanish & Coffee Conversation Circle', 'study-groups', 4, false, 'Free', 'instant'],
    ['Applied LLM Fine-Tuning Study Group', 'study-groups', 4, false, 'Free', 'instant'],
    ['Dogpatch First Friday Gallery Crawl', 'cultural', 5, false, 'Free', 'instant'],
    ['Mission Mural Walk & Tacos Tour', 'cultural', 5, false, '$15', 'instant'],
    ['SF Indie Acoustic & Jazz Salon', 'cultural', 5, false, '$12', 'approval'],
    ['Ferry Building Founders Coffee Walk', 'career', 6, false, 'Free', 'instant'],
    ['Staff Engineer Portfolio & Mock Panels', 'career', 6, false, 'Free', 'approval'],
    ['Product Design Critiques & Networking', 'career', 6, false, '$10', 'instant'],
    ['Lake Merritt Weekend Run & Brunch', 'sports', 0, false, 'Free', 'instant'],
  ];

  const activities = [];
  for (let i = 0; i < curatedEventTitles.length; i++) {
    const [title, catSlug, orgIdx, isTeamEvent, costInfo, joinMode] = curatedEventTitles[i];
    const cat = CATEGORY_META.find((c) => c.slug === catSlug) || CATEGORY_META[0];
    const org = organizers[orgIdx];
    const venue = BAY_AREA_VENUES[i % BAY_AREA_VENUES.length];
    const isOnline = title.toLowerCase().includes('online') || title.toLowerCase().includes('webgpu');
    const dayOffset = Math.max(1, Math.round(((i + 1) / curatedEventTitles.length) * 58));
    const startIso = addDaysIso(now, dayOffset, 17 + (i % 4));
    const endIso = addDaysIso(now, dayOffset, 20 + (i % 4));
    const capacity = isTeamEvent ? 36 : faker.number.int({ min: 16, max: 40 });

    const actDoc = await ActivityModel.findOneAndUpdate(
      { id: `act-${i + 1}` },
      {
        $set: {
          id: `act-${i + 1}`,
          title,
          categorySlug: cat.slug,
          categoryLabel: cat.label,
          categoryEmoji: cat.emoji,
          shortDescription: `${cat.label} meetup in ${isOnline ? 'an interactive online room' : venue.name}.`,
          fullDescription: faker.lorem.paragraphs(2),
          format: isOnline ? 'online' : 'in_person',
          locationName: isOnline ? 'GatherGrid Live Room' : venue.name,
          address: isOnline ? undefined : venue.address,
          onlinePlatform: isOnline ? 'Zoom + Discord' : undefined,
          lat: isOnline ? undefined : venue.lat,
          lng: isOnline ? undefined : venue.lng,
          startDateTime: startIso,
          endDateTime: endIso,
          timezone: 'America/Los_Angeles',
          capacity,
          waitlistEnabled: true,
          isTeamEvent,
          costInfo,
          bannerUrl: cat.banner,
          tags: [cat.slug, 'bay-area', isOnline ? 'virtual' : 'in-person'],
          status: 'published',
          organizerId: org._id.toString(),
          organizerName: org.organizationName || org.name,
          organizerBadge: orgIdx === 0 ? 'gold' : orgIdx <= 2 ? 'silver' : 'bronze',
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    activities.push(actDoc);
  }

  // 4 past completed events (for Sarah Jenkins & Alex Chen)
  const pastSpecs = [
    ['Summer Marin Headlands Coastal Hike', 'trips', 0, -14],
    ['Ocean Beach Twilight Volleyball Classic', 'sports', 0, -21],
    ['Open-Source LLMs & Evals Summit', 'hackathons', 1, -10],
    ['Mission Ceramic Glazing Intensive', 'workshops', 3, -7],
  ];
  const pastActivities = [];
  for (let i = 0; i < pastSpecs.length; i++) {
    const [title, catSlug, orgIdx, dayOffset] = pastSpecs[i];
    const cat = CATEGORY_META.find((c) => c.slug === catSlug) || CATEGORY_META[0];
    const org = organizers[orgIdx];
    const venue = BAY_AREA_VENUES[(i + 4) % BAY_AREA_VENUES.length];
    const doc = await ActivityModel.findOneAndUpdate(
      { id: `act-past-${i + 1}` },
      {
        $set: {
          id: `act-past-${i + 1}`,
          title,
          categorySlug: cat.slug,
          categoryLabel: cat.label,
          categoryEmoji: cat.emoji,
          shortDescription: `Completed ${cat.label.toLowerCase()} event at ${venue.name}.`,
          fullDescription: 'Successfully hosted with great community turnout.',
          format: 'in_person',
          locationName: venue.name,
          address: venue.address,
          lat: venue.lat,
          lng: venue.lng,
          startDateTime: addDaysIso(now, dayOffset, 17),
          endDateTime: addDaysIso(now, dayOffset, 20),
          timezone: 'America/Los_Angeles',
          capacity: 30,
          waitlistEnabled: true,
          isTeamEvent: false,
          costInfo: 'Free',
          bannerUrl: cat.banner,
          tags: [cat.slug, 'past-event'],
          status: 'completed',
          organizerId: org._id.toString(),
          organizerName: org.organizationName || org.name,
          organizerBadge: orgIdx === 0 ? 'gold' : 'silver',
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    pastActivities.push(doc);
  }

  // ── 3. Teams for team events ──
  const teamEvents = activities.filter((a) => a.isTeamEvent);
  const teams = [];
  for (let i = 0; i < teamEvents.length; i++) {
    const act = teamEvents[i];
    const leader = participants[i % participants.length];
    const teammate = participants[(i + 1) % participants.length];
    const team = await TeamModel.findOneAndUpdate(
      { id: `team-${i + 1}` },
      {
        $set: {
          id: `team-${i + 1}`,
          activityId: act.id,
          name: `${act.categoryLabel} Squad ${i + 1}`,
          description: `Collaborating for ${act.title}.`,
          leaderId: leader._id.toString(),
          leaderName: leader.name,
          members: [
            { userId: leader._id.toString(), userName: leader.name, role: 'Lead', avatarUrl: leader.avatarUrl },
            { userId: teammate._id.toString(), userName: teammate.name, role: 'Member', avatarUrl: teammate.avatarUrl },
          ],
          maxMembers: 4,
          lookingFor: ['Designer', 'Developer'],
          joinCode: `GG${100 + i}`,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    teams.push(team);
  }

  // ── 4. Registrations (Jordan: 3 upcoming confirmed, 1 waitlisted, 2 past attended; Sarah's events populated) ──
  async function upsertReg(activity, user, status, waitlistPosition) {
    const userId = user._id.toString();
    const deterministicId = `reg-${activity.id}-${userId}`;
    return RegistrationModel.findOneAndUpdate(
      { activityId: activity.id, userId },
      {
        $setOnInsert: { id: deterministicId },
        $set: {
          activityId: activity.id,
          userId,
          userName: user.name,
          userEmail: user.email,
          userAvatarUrl: user.avatarUrl,
          status,
          waitlistPosition,
          appliedAt: new Date().toISOString(),
          confirmedAt: status === 'confirmed' || status === 'attended' ? new Date().toISOString() : undefined,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  // Jordan Taylor's registrations
  await upsertReg(activities[0], jordanParticipant, 'confirmed');
  await upsertReg(activities[1], jordanParticipant, 'confirmed');
  await upsertReg(activities[7], jordanParticipant, 'confirmed');
  await upsertReg(activities[10], jordanParticipant, 'waitlisted', 1);
  await upsertReg(pastActivities[0], jordanParticipant, 'attended');
  await upsertReg(pastActivities[1], jordanParticipant, 'attended');

  // Populate attendee lists across all upcoming & past activities
  const allActivities = [...activities, ...pastActivities];
  for (let i = 0; i < allActivities.length; i++) {
    const act = allActivities[i];
    const isPast = act.status === 'completed';
    for (let pIdx = 1; pIdx < participants.length; pIdx++) {
      if ((i + pIdx) % 2 === 0) {
        const status = isPast
          ? 'attended'
          : act.joinMode === 'approval' && pIdx % 3 === 0
            ? 'pending'
            : 'confirmed';
        await upsertReg(act, participants[pIdx], status);
      }
    }

    // Recompute accurate registeredCount & waitlistCount from DB
    const [confirmedCount, waitlistedCount] = await Promise.all([
      RegistrationModel.countDocuments({
        activityId: act.id,
        status: { $in: ['confirmed', 'attended'] },
      }),
      RegistrationModel.countDocuments({
        activityId: act.id,
        status: 'waitlisted',
      }),
    ]);

    await ActivityModel.updateOne(
      { id: act.id },
      { $set: { registeredCount: confirmedCount, waitlistCount: waitlistedCount } },
    );
  }

  console.log(
    `[seed] Seeded: users=${await UserModel.countDocuments()}, activities=${await ActivityModel.countDocuments()}, teams=${await TeamModel.countDocuments()}, registrations=${await RegistrationModel.countDocuments()} (admin=${demoAdmin.email})`,
  );

  await mongoose.disconnect();
  console.log('[seed] Done.');
}

seed().catch((err) => {
  console.error('[seed] Failed:', err.message);
  process.exit(1);
});
