# Prompt: Add 8 New AI Features to StudyHub

## Project Context

StudyHub is a DGCA AME (Aircraft Maintenance Engineer) exam preparation app built with:
- **Frontend**: React + Vite + Tailwind CSS (in `client/`)
- **Backend**: Express.js + better-sqlite3 (in `server/`)
- **AI**: Anthropic Claude API via `@anthropic-ai/sdk` (in `server/services/claude.js`)
- **Design**: Dark aviation/cockpit theme with classes like `bg-cockpit-dark`, `bg-cockpit-card`, `border-cockpit-border`, `text-aviation-300`, `bg-aviation-600`, etc.
- **Mobile-first**: max-w-lg centered layout with bottom navigation

### Existing AI Features (DO NOT recreate these)
1. AI Chat with reference book citations (`/api/chat`)
2. AI MCQ/Quiz generation (`/api/generate/mcqs`)
3. AI Study Notes generation (`/api/generate/notes`)
4. AI Content generation (`/api/generate/content`)
5. AI Explanation generation (`/api/generate/explain`)
6. AI Flashcard generation (`/api/flashcards/generate`)
7. Spaced Repetition (SM-2 algorithm for flashcard review)
8. Revision Mode (review past quiz mistakes)

### Existing Database Tables (in `server/db/database.js`)
- `content` - study cards (title, subject, content, notes, source)
- `quiz_results` - quiz scores (topic, subject, difficulty, total_questions, correct_answers, percentage, time_taken, questions_json, created_at)
- `quiz_mistakes` - wrong answers (quiz_id, quiz_topic, question, options, correct, selected, explanation)
- `flashcards` - flashcards with SM-2 fields (front, back, module_id, topic, ease_factor, times_reviewed, next_review)
- `modules` - 17 CAR 66 modules (id, number, name, short, category, core_books, status)
- `topics` - topics per module (key, name, module_id, source, importance, status)
- `study_sessions` - time tracking (duration, page, created_at)
- `question_bank` - DGCA past paper questions
- `chat_messages` - chat history (session_id, role, content, module_id, references_json)

### Existing Routes
- `/api/content`, `/api/user`, `/api/generate`, `/api/quiz`, `/api/pdfs`, `/api/pdf-merge`, `/api/exam`, `/api/analytics`, `/api/flashcards`, `/api/feed-posts`, `/api/chat`, `/api/question-bank`, `/api/study-materials`

### Existing Pages
- Feed (`/`), Explore (`/explore`), Quiz (`/quiz`), Library (`/library`), Profile (`/profile`), StudyCard (`/study/:id`), Revision (`/revision`), AddContent (`/add`), ExamTracker (`/exam`), TopicStudy (`/topic-study`), Flashcards (`/flashcards`), Chat (`/chat`), Import (`/import`)

### Bottom Navigation (5 tabs)
Feed, Exam, Ask (Chat), Cards (Flashcards), Profile

---

## TASK: Add these 8 new AI features

### Feature 1: AI Weak Topic Detector

**What it does**: Analyzes the user's quiz results, mistakes, and topic completion data to identify their weakest areas and recommend what to study next, ranked by priority.

**Backend**:
- Add a new function `analyzeWeakTopics()` in `server/services/claude.js` that:
  - Queries `quiz_results` (topic, percentage, difficulty grouped) and `quiz_mistakes` (most frequent quiz_topic) from the database
  - Queries `topics` table to see which modules have lowest completion
  - Sends this data to Claude API asking it to analyze weak areas, rank them by urgency, and provide specific study recommendations
  - Returns: `{ weakTopics: [{ topic, module, score, reason, recommendation, priority }], summary }` 
- Add route `GET /api/analytics/weak-topics` in `server/routes/analytics.js`

**Frontend**:
- Add a "Weak Topics" section on the Profile page (overview tab) that shows the AI-analyzed weak areas with priority badges (High/Medium/Low)
- Each weak topic card should have a "Study Now" button that navigates to `/topic-study?topic=...&module=...`
- Show a loading skeleton while AI analyzes

---

### Feature 2: AI Study Plan Generator

**What it does**: Creates a personalized day-by-day study plan based on the user's exam date, current progress, weak areas, and available study time.

**Backend**:
- Add function `generateStudyPlan(examDate, hoursPerDay, currentProgress, weakTopics)` in `server/services/claude.js` that:
  - Takes exam date, daily study hours, module progress data from `topics` + `modules` tables, and quiz performance data
  - Asks Claude to create a structured week-by-week study plan with daily tasks
  - Returns JSON: `{ plan: [{ week, days: [{ day, date, tasks: [{ topic, module, type, duration, reason }] }] }], totalWeeks, advice }`
- Add new DB table `study_plans` (id, exam_date, hours_per_day, plan_json, created_at)
- Add routes in a new file `server/routes/study-plan.js`:
  - `POST /api/study-plan/generate` - generate new plan
  - `GET /api/study-plan` - get current plan
  - `DELETE /api/study-plan` - delete plan
- Register route in `server/index.js`: `app.use('/api/study-plan', rateLimit(5), require('./routes/study-plan'));`

**Frontend**:
- Create new page `client/src/pages/StudyPlan.jsx` at route `/study-plan`
- Setup screen: inputs for exam date (date picker), hours per day (slider 1-8), and a "Generate My Plan" button
- Plan view: show a weekly calendar-style layout with daily tasks as cards
  - Each task shows: topic name, module, type icon (read/quiz/revise), estimated duration
  - Tasks should be tappable to navigate to the relevant study page
  - Color-code by type: blue for learn, green for quiz, amber for revision
- Add a link to Study Plan from the Exam Tracker page (`/exam`)

---

### Feature 3: AI Mnemonics Generator

**What it does**: Creates memorable memory tricks, acronyms, and association techniques for hard-to-remember aviation facts, formulas, and lists.

**Backend**:
- Add function `generateMnemonics(topic, facts)` in `server/services/claude.js` that:
  - Takes a topic and optionally specific facts/lists to memorize
  - Asks Claude to create mnemonics using: acronyms, visual associations, rhymes, stories, chunking techniques
  - Returns JSON: `{ mnemonics: [{ fact, mnemonic, technique, explanation }] }`
- Add new DB table `mnemonics` (id, topic, fact, mnemonic, technique, explanation, source DEFAULT 'ai', created_at)
- Add routes in a new file `server/routes/mnemonics.js`:
  - `POST /api/mnemonics/generate` - generate mnemonics for a topic
  - `GET /api/mnemonics` - list all saved mnemonics (with optional ?topic= filter)
  - `DELETE /api/mnemonics/:id` - delete a mnemonic
- Register in `server/index.js`: `app.use('/api/mnemonics', rateLimit(10), require('./routes/mnemonics'));`

**Frontend**:
- Add a "Memory Tricks" section within the TopicStudy page (`/topic-study`) as a new tab alongside Learn and Quiz
- Show generated mnemonics as cards with:
  - The fact on top
  - The mnemonic highlighted in a colored box
  - Technique badge (Acronym, Story, Visual, Rhyme)
  - Explanation below
- Also add a small "Mnemonics" button in the Chat page header that generates mnemonics for the current module

---

### Feature 4: AI Answer Evaluator

**What it does**: Students type a short/long answer to a question, and AI grades it, gives a score out of 10, highlights what's correct/missing, and provides a model answer.

**Backend**:
- Add function `evaluateAnswer(question, studentAnswer, topic, subject)` in `server/services/claude.js` that:
  - Takes the question, student's written answer, topic, and subject
  - Asks Claude to: evaluate accuracy, give score (0-10), highlight correct points, identify missing points, suggest improvements, provide a model answer
  - Returns JSON: `{ score, maxScore: 10, feedback, correctPoints: [], missingPoints: [], improvements: [], modelAnswer }`
- Add route `POST /api/generate/evaluate-answer` in `server/routes/generate.js`

**Frontend**:
- Create new page `client/src/pages/AnswerPractice.jsx` at route `/answer-practice`
- Flow:
  1. Enter or auto-generate a question (AI generates one if topic provided)
  2. Student types their answer in a large textarea
  3. Tap "Evaluate" button
  4. Show results: score circle (like quiz results), feedback card, correct points (green checkmarks), missing points (red X marks), model answer in a collapsible section
- Add link to Answer Practice from the Explore page
- Add route in App.jsx

---

### Feature 5: AI Topic Summarizer ("Explain Like I'm 5" Mode)

**What it does**: Takes any complex aviation topic and explains it in ultra-simple language with analogies, like explaining to a complete beginner. Three complexity levels: ELI5, Simple, Technical.

**Backend**:
- Add function `simplifyTopic(topic, level, content)` in `server/services/claude.js` that:
  - Takes topic, complexity level ('eli5' | 'simple' | 'technical'), and optional existing content
  - For ELI5: uses everyday analogies, no jargon, fun comparisons
  - For Simple: basic technical language, step by step, with diagrams described in text
  - For Technical: full DGCA exam-level detail
  - Returns: `{ explanation, level, analogies: [], keyTakeaways: [] }`
- Add route `POST /api/generate/simplify` in `server/routes/generate.js`

**Frontend**:
- Add a complexity toggle (3 buttons: ELI5 / Simple / Technical) to the existing TopicStudy page Learn tab
- When user switches levels, fetch the simplified version and display it
- The ELI5 version should have a distinct visual style - slightly larger text, more spacing, maybe a different accent color (amber/yellow)
- Cache results so switching back doesn't re-fetch

---

### Feature 6: AI Concept Connector

**What it does**: For any topic, shows how it connects to other topics across modules - what prerequisites it needs and what it leads to. Helps build a mental model of how everything fits together.

**Backend**:
- Add function `getConceptConnections(topic, module)` in `server/services/claude.js` that:
  - Takes a topic and module
  - Queries existing topics from the `topics` table for context
  - Asks Claude to identify: prerequisites (what you need to know first), related topics (in same module), cross-module connections, and what this topic leads to
  - Returns JSON: `{ topic, connections: { prerequisites: [{ topic, module, why }], related: [{ topic, module, relationship }], leadsTo: [{ topic, module, why }] }, summary }`
- Add route `POST /api/generate/connections` in `server/routes/generate.js`

**Frontend**:
- Add a "Connections" button/icon in the TopicStudy page header
- When tapped, show a modal/overlay with a visual connection map:
  - Center: current topic (highlighted card)
  - Left column: Prerequisites (with arrows pointing to center)
  - Right column: Leads To (with arrows pointing from center)
  - Bottom: Related Topics
  - Each item is tappable to navigate to that topic's study page
- Use color coding: green for completed prerequisite topics, amber for in-progress, gray for not started
- Use the existing topic `status` field from the DB to determine colors

---

### Feature 7: AI Previous Year Paper Analyzer

**What it does**: Analyzes the question bank data to identify most-frequently-asked topics, predict high-probability topics for next exam, and show topic-wise question distribution.

**Backend**:
- Add function `analyzePaperPatterns(moduleId)` in `server/services/claude.js` that:
  - Queries `question_bank` table grouped by module_id, sub_module, year, session
  - Counts question frequency per topic
  - Sends frequency data to Claude to identify patterns, predict important topics, suggest focus areas
  - Returns JSON: `{ hotTopics: [{ topic, frequency, trend, prediction }], yearWiseBreakdown: [{ year, topTopics }], recommendations: [], moduleAnalysis: { strengths, gaps } }`
- Add route `GET /api/question-bank/analysis?moduleId=` in `server/routes/question-bank.js`

**Frontend**:
- Add an "Analysis" tab or section in the ExamTracker page (`/exam`)
- Show:
  - "Hot Topics" - most asked topics with fire badges and frequency counts
  - "Predicted Important" - AI-predicted high-probability topics for next exam
  - Bar chart showing topic-wise question distribution (using recharts, already installed)
  - Year-wise trend if data available
- Each topic should be tappable to go to `/topic-study?topic=...`

---

### Feature 8: Smart Daily Quiz

**What it does**: Auto-generates a personalized daily quiz focused on the user's weak areas, due flashcard topics, and topics they haven't practiced recently. Adapts difficulty based on performance.

**Backend**:
- Add function `generateSmartQuiz()` in `server/services/claude.js` that:
  - Queries `quiz_mistakes` for frequently-missed topics
  - Queries `flashcards` for topics with low ease_factor (struggling cards)
  - Queries `quiz_results` to find topics not practiced in last 7 days
  - Queries `topics` where status = 'in_progress'
  - Picks a weighted mix of topics (50% weak areas, 30% not practiced recently, 20% random for variety)
  - Generates MCQs using these targeted topics
  - Adapts difficulty: if recent avg score > 80%, use harder questions; if < 50%, use easier
  - Returns: `{ mcqs: [...], focusAreas: [{ topic, reason }], adaptedDifficulty }`
- Add new DB table `daily_quizzes` (id, date TEXT UNIQUE, topics_json, score, completed INTEGER DEFAULT 0, created_at)
- Add routes in `server/routes/quiz.js`:
  - `GET /api/quiz/daily` - get today's smart quiz (generate if not exists)
  - `POST /api/quiz/daily/submit` - submit daily quiz results
  - `GET /api/quiz/daily/streak` - get daily quiz completion streak

**Frontend**:
- Add a "Daily Quiz" card at the top of the Feed page (`/`) - prominent, eye-catching
  - Shows: "Your Daily Challenge" with a brain icon
  - If not completed today: "10 questions tailored to your weak areas" with a "Start" button
  - If completed today: show score, "Completed!" badge with green checkmark
  - Show daily quiz streak counter
- The quiz itself reuses the existing Quiz page UI but passes the smart-generated questions
- Add a small daily quiz indicator on the bottom nav (a dot badge on Feed icon if daily quiz is pending)

---

## Implementation Rules

1. **Follow existing patterns exactly**:
   - Backend routes use `const router = express.Router();` with `module.exports = router`
   - Claude API calls use `const Anthropic = require('@anthropic-ai/sdk');` with `client.messages.create()` using model `'claude-sonnet-4-20250514'`
   - Database uses `const db = require('../db/database');` with `db.prepare()` for queries
   - Frontend uses functional components with hooks, Tailwind CSS, lucide-react icons
   - All API calls use `const API = '/api';` pattern

2. **Design consistency**:
   - Use the cockpit theme: `bg-cockpit-dark`, `bg-cockpit-card`, `bg-cockpit-panel`, `border-cockpit-border`, `text-aviation-300`, `bg-aviation-600`, `text-cockpit-glow`
   - Cards use `rounded-2xl` or `rounded-xl` with `border border-cockpit-border`
   - Buttons use `bg-aviation-600 rounded-xl font-semibold`
   - Text sizes: headers `text-sm font-bold` or `text-lg font-bold`, body `text-xs`, tiny `text-[10px]`
   - Loading states use `<Loader2 className="animate-spin" />` from lucide-react
   - All pages must have `pb-20` for bottom nav spacing

3. **Database migrations**: Add new tables using `CREATE TABLE IF NOT EXISTS` in `server/db/database.js` alongside existing tables. Add indexes where appropriate.

4. **Route registration**: Register all new routes in `server/index.js` with rate limiting on AI routes: `rateLimit(10)` for generation endpoints.

5. **App.jsx routing**: Add new page routes in `client/src/App.jsx` using the existing pattern with lazy imports if needed.

6. **AI prompts**: All Claude prompts should include the `DGCA_SYSTEM` prompt as system message for consistency. JSON responses should be parsed with the regex pattern: `text.match(/\{[\s\S]*\}/)` like existing code does.

7. **Error handling**: Follow existing pattern - try/catch in routes, `console.error` for logging, return `{ error: 'message' }` on failure.

8. **No auth needed**: This is a single-user app, no authentication required.

9. **Keep existing features intact**: Do NOT modify or break any existing functionality. Only add new code.

10. **Mobile-first**: All new UI must work well on mobile screens (max-w-lg container).
