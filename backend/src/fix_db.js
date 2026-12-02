const { MongoClient, ObjectId } = require('mongodb');
require('dotenv').config();

const EVENT_TYPE_VALUES = ['CLASS', 'EXAM', 'DEADLINE', 'PERSONAL', 'OTHER'];
const EVENT_SOURCE_VALUES = ['GOOGLE_ICS', 'MANUAL'];
const EVENT_TYPE_ALIASES = new Map(EVENT_TYPE_VALUES.map(value => [value.toLowerCase(), value]));
const EVENT_SOURCE_ALIASES = new Map([
  ['google_ics', 'GOOGLE_ICS'],
  ['googleics', 'GOOGLE_ICS'],
  ['google', 'GOOGLE_ICS'],
  ['ics', 'GOOGLE_ICS'],
  ['manual', 'MANUAL'],
]);

function coerceEventType(value) {
  if (EVENT_TYPE_VALUES.includes(value)) return value;
  const raw = value === undefined || value === null ? '' : String(value).trim().toLowerCase();
  return EVENT_TYPE_ALIASES.get(raw) || 'OTHER';
}

function coerceEventSource(value) {
  if (EVENT_SOURCE_VALUES.includes(value)) return value;
  const raw = value === undefined || value === null ? '' : String(value).trim().toLowerCase();
  return EVENT_SOURCE_ALIASES.get(raw) || 'MANUAL';
}

function fallbackIcsUid(doc, source) {
  const prefix = source === 'GOOGLE_ICS' ? 'imported' : 'manual';
  return `${prefix}-${doc._id.toString()}`;
}

async function run() {
  const client = new MongoClient(process.env.DATABASE_URL);
  await client.connect();
  const db = client.db();

  const collectionsToFix = [
    { name: 'tasks', fields: ['userId', 'subjectId'] },
    { name: 'subjects', fields: ['userId'] },
    { name: 'class_schedules', fields: ['userId', 'subjectId'] },
    { name: 'exams', fields: ['userId', 'subjectId'] },
    { name: 'calendar_events', fields: ['userId', 'subjectId'] },
    { name: 'notifications', fields: ['userId', 'taskId'] }
  ];

  for (const collConfig of collectionsToFix) {
    const coll = db.collection(collConfig.name);
    const docs = await coll.find().toArray();
    let fixed = 0;
    
    for (const doc of docs) {
      const setOps = {};
      let needsFix = false;

      for (const field of collConfig.fields) {
        if (doc[field] && typeof doc[field] === 'string') {
          if (doc[field].length === 24) {
            setOps[field] = new ObjectId(doc[field]);
            needsFix = true;
          }
        }
      }

      if (needsFix) {
        try {
          await coll.updateOne({ _id: doc._id }, { $set: setOps });
          fixed++;
        } catch (e) {
          if (e.code === 11000) {
            // Duplicate key. This means an ObjectId version already exists. Delete the string version!
            await coll.deleteOne({ _id: doc._id });
          } else {
            console.error(e);
          }
        }
      }
    }
    console.log(`Fixed/Deleted ${fixed} docs in ${collConfig.name}`);
  }

  const calendarEvents = db.collection('calendar_events');
  const calendarDocs = await calendarEvents.find({}, { projection: { eventType: 1, source: 1, icsUid: 1 } }).toArray();
  let enumFixed = 0;
  for (const doc of calendarDocs) {
    const setOps = {};
    const eventType = coerceEventType(doc.eventType);
    const source = coerceEventSource(doc.source);
    if (doc.eventType !== eventType) setOps.eventType = eventType;
    if (doc.source !== source) setOps.source = source;
    if (!doc.icsUid) setOps.icsUid = fallbackIcsUid(doc, source);
    if (Object.keys(setOps).length) {
      await calendarEvents.updateOne({ _id: doc._id }, { $set: setOps });
      enumFixed++;
    }
  }
  console.log(`Fixed ${enumFixed} enum docs in calendar_events`);

  console.log('Fixed ALL DB types!');
  await client.close();
}
run();
