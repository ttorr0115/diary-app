require('dotenv').config();
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const methodOverride = require('method-override');
const Diary = require('./models/Diary');

const app = express();

app.engine('ejs', require('ejs').__express);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

// DB 주소는 코드에 쓰지 않고 환경변수(MONGODB_URI)에서만 읽는다.
// 서버리스(Vercel) 환경에서 연결을 재사용하기 위한 캐시
let cached = global._mongoose;
if (!cached) cached = global._mongoose = { conn: null, promise: null };

async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI 환경변수가 설정되지 않았습니다.');
  if (!cached.promise) cached.promise = mongoose.connect(process.env.MONGODB_URI);
  cached.conn = await cached.promise;
  return cached.conn;
}

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

// READ (목록)
app.get('/', async (req, res, next) => {
  try {
    const diaries = await Diary.find().sort({ date: -1 });
    res.render('index', { diaries });
  } catch (err) { next(err); }
});

// CREATE (작성 화면)
app.get('/diaries/new', (req, res) => res.render('new'));

// CREATE (저장)
app.post('/diaries', async (req, res, next) => {
  try {
    const { title, content, date } = req.body;
    await Diary.create({ title, content, date: date || Date.now() });
    res.redirect('/');
  } catch (err) { next(err); }
});

// READ (상세)
app.get('/diaries/:id', async (req, res, next) => {
  try {
    const diary = await Diary.findById(req.params.id);
    if (!diary) return res.status(404).send('일기를 찾을 수 없습니다.');
    res.render('show', { diary });
  } catch (err) { next(err); }
});

// UPDATE (수정 화면)
app.get('/diaries/:id/edit', async (req, res, next) => {
  try {
    const diary = await Diary.findById(req.params.id);
    if (!diary) return res.status(404).send('일기를 찾을 수 없습니다.');
    res.render('edit', { diary });
  } catch (err) { next(err); }
});

// UPDATE (저장)
app.put('/diaries/:id', async (req, res, next) => {
  try {
    const { title, content, date } = req.body;
    await Diary.findByIdAndUpdate(req.params.id, { title, content, date });
    res.redirect('/diaries/' + req.params.id);
  } catch (err) { next(err); }
});

// DELETE
app.delete('/diaries/:id', async (req, res, next) => {
  try {
    await Diary.findByIdAndDelete(req.params.id);
    res.redirect('/');
  } catch (err) { next(err); }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('서버 오류: ' + err.message);
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log('http://localhost:' + port));
}

module.exports = app;
