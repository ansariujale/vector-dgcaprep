const db = require('./database');
const modules = require('../data/seed/modules.json');
const refBooks = require('../data/seed/reference-books.json');

console.log('Seeding database...');

// Drop and recreate to handle schema changes
db.exec('DELETE FROM topics');
db.exec('DELETE FROM modules');
db.exec('DELETE FROM reference_books');

const insertModule = db.prepare(`
  INSERT OR REPLACE INTO modules (id, number, name, short, category, core_books, reference_books, question_count, exam_duration, roadmap_notes)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertTopic = db.prepare(`
  INSERT OR REPLACE INTO topics (key, name, module_id, source, importance, questions_b1, knowledge_level)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);

const seedAll = db.transaction(() => {
  for (const mod of modules) {
    insertModule.run(
      mod.id, mod.number, mod.name, mod.short,
      mod.category,
      JSON.stringify(mod.coreBooks),
      JSON.stringify(mod.referenceBooks || []),
      JSON.stringify(mod.questionCount || {}),
      JSON.stringify(mod.examDuration || {}),
      mod.roadmapNotes || ''
    );

    for (const topic of mod.topics) {
      insertTopic.run(
        topic.key, topic.name, mod.id, topic.source, topic.importance,
        topic.questionsB1 || topic.questionsB2 || topic.questions || 0,
        JSON.stringify(topic.level || {})
      );
    }
  }
});

seedAll();

// Seed reference books
const insertBook = db.prepare(`
  INSERT INTO reference_books (title, author, module_ids, topics, description)
  VALUES (?, ?, ?, ?, ?)
`);

const seedBooks = db.transaction(() => {
  for (const book of refBooks) {
    insertBook.run(
      book.title,
      book.author || '',
      JSON.stringify(book.modules || []),
      JSON.stringify([]),
      book.description || book.category || ''
    );
  }
});
seedBooks();

const bookCount = db.prepare('SELECT COUNT(*) as count FROM reference_books').get().count;
const modCount = db.prepare('SELECT COUNT(*) as count FROM modules').get().count;
const topicCount = db.prepare('SELECT COUNT(*) as count FROM topics').get().count;
console.log(`Seeded ${modCount} modules, ${topicCount} topics, and ${bookCount} reference books.`);
process.exit(0);
