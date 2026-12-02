'use strict';
const { MongoClient, ObjectId } = require('mongodb');
const { DATABASE_URL } = require('./env');

const DB_NAME = DATABASE_URL.split('/').pop().split('?')[0] || 'study_planner';

/**
 * Tạo kết nối native MongoDB và lấy collection.
 * Luôn gọi client.close() sau khi dùng xong.
 * @param {string} collectionName - tên collection trong MongoDB
 */
async function getNative(collectionName) {
  const client = new MongoClient(DATABASE_URL);
  await client.connect();
  const col = client.db(DB_NAME).collection(collectionName);
  return { col, client, ObjectId };
}

module.exports = { getNative };
