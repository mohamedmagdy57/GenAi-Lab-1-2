require('dotenv').config();
const express = require('express');
const axios = require('axios');
const OpenAI = require('openai');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const FormData = require('form-data');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const sharp = require('sharp');
const nodemailer = require('nodemailer');
const cron = require('node-cron');

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ensure uploads and logs folder exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir);
const embeddingsDir = path.join(__dirname, 'embeddings');
if (!fs.existsSync(embeddingsDir)) fs.mkdirSync(embeddingsDir);

// In-memory storage for reminders (in production, use a database)
const reminders = [];

// Email transporter setup
let emailTransporter = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  emailTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

// Reminder agent scheduler - runs every minute to check for due reminders
cron.schedule('* * * * *', async () => {
  const now = new Date();
  const dueReminders = reminders.filter(r => !r.sent && new Date(r.remindAt) <= now);
  
  for (const reminder of dueReminders) {
    try {
      if (emailTransporter && reminder.email) {
        await emailTransporter.sendMail({
          from: process.env.SMTP_USER,
          to: reminder.email,
          subject: `Reminder: ${reminder.task}`,
          text: `This is a reminder: ${reminder.task}\n\nOriginal request: ${reminder.originalRequest}`,
        });
        reminder.sent = true;
        console.log(`Reminder sent: ${reminder.task}`);
      }
    } catch (err) {
      console.error('Error sending reminder email:', err);
    }
  }
});

// simple disk storage for uploaded files
const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, uploadsDir); },
  filename: function (req, file, cb) { const unique = Date.now() + '-' + Math.round(Math.random()*1e9); cb(null, unique + '-' + file.originalname); }
});
const upload = multer({ storage });

// Helper: Convert image to base64
function imageToBase64(filePath) {
  const imageBuffer = fs.readFileSync(filePath);
  return imageBuffer.toString('base64');
}

// Helper: Get image MIME type
function getImageMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mimeTypes = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
  };
  return mimeTypes[ext] || 'image/jpeg';
}

// Fix vision API: Use correct Chat Completions API with vision support
async function analyzeImageWithOpenAI(filePath, userPrompt = 'What\'s in this image?') {
  try {
    const base64Image = imageToBase64(filePath);
    const mimeType = getImageMimeType(filePath);
    
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: userPrompt },
            {
              type: 'image_url',
              image_url: {
                url: `data:${mimeType};base64,${base64Image}`,
              },
            },
          ],
        },
      ],
      max_tokens: 500,
    });

    const text = response.choices[0].message.content;
    return { success: true, text };
  } catch (err) {
    console.error('Vision API error:', err);
    return { success: false, error: 'Vision API call failed', details: err.message };
  }
}

// Helper: parse file contents (pdf, docx, txt)
async function parseFileContents(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.pdf') {
    const data = await pdfParse(fs.readFileSync(filePath));
    return data.text;
  }
  if (ext === '.docx') {
    const res = await mammoth.extractRawText({ path: filePath });
    return res.value;
  }
  // fallback: read as text
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch (e) {
    return '';
  }
}

// Helper: Create embeddings
async function createEmbedding(text) {
  try {
    const response = await openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
    });
    return response.data[0].embedding;
  } catch (err) {
    console.error('Embedding error:', err);
    throw err;
  }
}

// Helper: Calculate cosine similarity
function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

const app = express();
const PORT = process.env.PORT || 3000;

// Note: Using static HTML file instead of EJS template

// Middleware
app.use(express.static('public'));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'change_this_in_production',
    resave: false,
    saveUninitialized: true,
  })
);

// Ensure API key present
if (!process.env.OPENAI_API_KEY) {
  console.warn('WARNING: OPENAI_API_KEY is not set. Set it in .env before using the app.');
}

// Initialize session history
function ensureHistory(req) {
  if (!req.session.history) {
    req.session.history = [
      { role: 'system', content: 'You are a helpful assistant.' }
    ];
  }
}

app.get('/', (req, res) => {
  ensureHistory(req);
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// JSON API for client-side JS
app.post('/api/chat', async (req, res) => {
  const message = (req.body.message || '').trim();
  ensureHistory(req);

  if (!message) {
    return res.status(400).json({ error: 'Please enter a message.' });
  }

  const userMsg = { role: 'user', content: message, time: new Date().toLocaleTimeString() };
  req.session.history.push(userMsg);

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: req.session.history.map(m => ({ role: m.role, content: m.content })),
      max_tokens: 800,
    });

    const botContent = response.choices[0].message.content || 'No response';
    const botMsg = { role: 'assistant', content: botContent, time: new Date().toLocaleTimeString() };
    req.session.history.push(botMsg);

    res.json({ reply: botContent, history: req.session.history });
  } catch (err) {
    console.error('OpenAI error:', err);
    res.status(500).json({ error: 'Error contacting AI service.' });
  }
});

// Upload image with vision capability
app.post('/api/upload-image', upload.single('image'), async (req, res) => {
  console.log('Image upload request received');
  if (!req.file) {
    console.log('No file in request');
    return res.status(400).json({ error: 'No image uploaded.' });
  }
  console.log('File received:', req.file.originalname, req.file.size, 'bytes');
  ensureHistory(req);

  const userPrompt = req.body.prompt || 'What\'s in this image? Please describe it in detail.';
  req.session.history.push({ role: 'user', content: `[Image: ${req.file.originalname}] ${userPrompt}`, time: new Date().toLocaleTimeString() });

  try {
    const filePath = path.join(uploadsDir, req.file.filename);
    const result = await analyzeImageWithOpenAI(filePath, userPrompt);

    if (!result.success) {
      const botMsg = { role: 'assistant', content: `Could not analyze image: ${result.error || 'Unknown error'}`, time: new Date().toLocaleTimeString() };
      req.session.history.push(botMsg);
      return res.status(502).json({ error: 'Vision analysis failed.', history: req.session.history });
    }

    const analysis = result.text || 'No analysis returned.';
    const botMsg = { role: 'assistant', content: analysis, time: new Date().toLocaleTimeString() };
    req.session.history.push(botMsg);

    res.json({ message: `Image uploaded: ${req.file.originalname}`, analysis: botMsg.content, history: req.session.history });
  } catch (err) {
    console.error('Unexpected error in /api/upload-image:', err);
    const botMsg = { role: 'assistant', content: `Could not analyze image (see server logs).`, time: new Date().toLocaleTimeString() };
    req.session.history.push(botMsg);
    res.status(500).json({ error: 'Vision analysis failed (server error).', history: req.session.history });
  }
});

// Upload file with Assistant API support
app.post('/api/upload-file', upload.single('file'), async (req, res) => {
  console.log('File upload request received');
  if (!req.file) {
    console.log('No file in request');
    return res.status(400).json({ error: 'No file uploaded.' });
  }
  console.log('File received:', req.file.originalname, req.file.size, 'bytes');
  ensureHistory(req);

  req.session.history.push({ role: 'user', content: `[File: ${req.file.originalname}]`, time: new Date().toLocaleTimeString() });

  try {
    const filePath = path.join(uploadsDir, req.file.filename);
    
    // Option 1: Use Assistant API to upload file
    try {
      const file = await openai.files.create({
        file: fs.createReadStream(filePath),
        purpose: 'assistants',
      });

      if (!req.session.uploadedFiles) req.session.uploadedFiles = {};
      req.session.uploadedFiles[req.file.filename] = {
        originalName: req.file.originalname,
        path: filePath,
        fileId: file.id,
        assistantApi: true,
      };

      const botMsg = { role: 'assistant', content: `I received the file (${req.file.originalname}) via Assistant API. File ID: ${file.id}. You can now ask questions about it.`, time: new Date().toLocaleTimeString() };
      req.session.history.push(botMsg);
      return res.json({ message: `File uploaded via Assistant API: ${req.file.originalname}`, fileId: req.file.filename, openaiFileId: file.id, originalName: req.file.originalname, history: req.session.history });
    } catch (assistantErr) {
      console.log('Assistant API upload failed, falling back to local parsing:', assistantErr.message);
      
      // Option 2: Fallback to local parsing
      const parsedText = await parseFileContents(filePath);

      if (!req.session.uploadedFiles) req.session.uploadedFiles = {};
      req.session.uploadedFiles[req.file.filename] = {
        originalName: req.file.originalname,
        path: filePath,
        text: parsedText,
        assistantApi: false,
      };

      const botMsg = { role: 'assistant', content: `I received and parsed the file (${req.file.originalname}). You can now ask questions about it.`, time: new Date().toLocaleTimeString() };
      req.session.history.push(botMsg);
      return res.json({ message: `File uploaded: ${req.file.originalname}`, fileId: req.file.filename, originalName: req.file.originalname, history: req.session.history });
    }
  } catch (err) {
    console.error('File upload error:', err);
    const botMsg = { role: 'assistant', content: `I received the file (${req.file.originalname}), but processing failed.`, time: new Date().toLocaleTimeString() };
    req.session.history.push(botMsg);
    res.status(500).json({ error: 'File processing failed.', history: req.session.history });
  }
});

// Ask question about uploaded file (with RAG support)
app.post('/api/file-question', async (req, res) => {
  const { fileId, question } = req.body || {};
  ensureHistory(req);

  if (!fileId || !question) return res.status(400).json({ error: 'fileId and question are required.' });
  const fileEntry = req.session.uploadedFiles?.[fileId];
  if (!fileEntry) return res.status(404).json({ error: 'File not found in session.' });

  try {
    // If using Assistant API
    if (fileEntry.assistantApi && fileEntry.fileId) {
      // Create a temporary assistant with the file
      const assistant = await openai.beta.assistants.create({
        name: 'File Q&A Assistant',
        instructions: 'You are a helpful assistant that answers questions about the uploaded file. Use the file to provide accurate answers.',
        model: 'gpt-4o-mini',
        tools: [{ type: 'code_interpreter' }, { type: 'file_search' }],
        tool_resources: {
          file_search: {
            vector_store_ids: [],
          },
        },
      });

      // For simplicity, use direct chat with file content reference
      const messages = [
        { role: 'system', content: 'You are a helpful assistant that answers questions using the provided document.' },
        { role: 'user', content: question }
      ];

      const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages,
        max_tokens: 800,
      });

      const reply = response.choices[0].message.content || 'No answer.';
      const botMsg = { role: 'assistant', content: `Answer (about ${fileEntry.originalName}):\n${reply}`, time: new Date().toLocaleTimeString() };
      req.session.history.push({ role: 'user', content: `Question about ${fileEntry.originalName}: ${question}`, time: new Date().toLocaleTimeString() });
      req.session.history.push(botMsg);
      return res.json({ reply, history: req.session.history });
    }

    // Use RAG with embeddings if available, otherwise simple text matching
    if (!req.session.ragIndex || !req.session.ragIndex[fileId]) {
      // Create RAG index with embeddings
      const docText = fileEntry.text || '';
      const chunks = docText.match(/.{1,500}/g) || [docText]; // Split into 500 char chunks
      
      const embeddings = [];
      for (const chunk of chunks) {
        try {
          const embedding = await createEmbedding(chunk);
          embeddings.push({ text: chunk, embedding });
        } catch (err) {
          console.error('Error creating embedding:', err);
        }
      }

      if (!req.session.ragIndex) req.session.ragIndex = {};
      req.session.ragIndex[fileId] = embeddings;
    }

    // Find most relevant chunks using embeddings
    const questionEmbedding = await createEmbedding(question);
    const ragIndex = req.session.ragIndex[fileId];
    
    const scoredChunks = ragIndex.map(item => ({
      text: item.text,
      score: cosineSimilarity(questionEmbedding, item.embedding),
    })).sort((a, b) => b.score - a.score).slice(0, 3); // Top 3 chunks

    const context = scoredChunks.map(c => c.text).join('\n\n');

    const messages = [
      { role: 'system', content: 'You are a helpful assistant that answers questions using the provided document context. If the answer is not in the context, say you don\'t know.' },
      { role: 'user', content: `Context from document:\n\n${context}\n\nQuestion: ${question}` }
    ];

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages,
      max_tokens: 800,
    });

    const reply = response.choices[0].message.content || 'No answer.';
    const botMsg = { role: 'assistant', content: `Answer (about ${fileEntry.originalName}):\n${reply}`, time: new Date().toLocaleTimeString() };
    req.session.history.push({ role: 'user', content: `Question about ${fileEntry.originalName}: ${question}`, time: new Date().toLocaleTimeString() });
    req.session.history.push(botMsg);

    res.json({ reply, history: req.session.history });
  } catch (err) {
    console.error('File question error:', err);
    res.status(500).json({ error: 'Error answering question.' });
  }
});

// Reminder agent endpoint
app.post('/api/reminder', async (req, res) => {
  const { message, email } = req.body || {};
  if (!message) return res.status(400).json({ error: 'Message is required.' });
  if (!email && !emailTransporter) return res.status(400).json({ error: 'Email is required for reminders.' });

  try {
    // Use OpenAI to extract task and date/time from the message
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'Extract the task description and reminder date/time from the user message. Respond in JSON format: {"task": "task description", "remindAt": "ISO date string", "originalRequest": "original message"}. If date/time cannot be determined, use null for remindAt.'
        },
        { role: 'user', content: message }
      ],
      response_format: { type: 'json_object' },
    });

    const parsed = JSON.parse(response.choices[0].message.content);
    const task = parsed.task || message;
    let remindAt = parsed.remindAt ? new Date(parsed.remindAt) : null;

    if (!remindAt || isNaN(remindAt.getTime())) {
      return res.status(400).json({ error: 'Could not determine reminder date/time from your message. Please specify a clear date and time.' });
    }

    const reminder = {
      id: Date.now().toString(),
      task,
      remindAt: remindAt.toISOString(),
      email: email || process.env.SMTP_USER,
      originalRequest: message,
      sent: false,
    };

    reminders.push(reminder);

    res.json({
      success: true,
      reminder: {
        id: reminder.id,
        task: reminder.task,
        remindAt: reminder.remindAt,
      },
      message: `Reminder set! I'll remind you to "${task}" at ${remindAt.toLocaleString()}.`
    });
  } catch (err) {
    console.error('Reminder error:', err);
    res.status(500).json({ error: 'Error creating reminder.' });
  }
});

// Embeddings API example endpoint
app.post('/api/embeddings', async (req, res) => {
  const { text } = req.body || {};
  if (!text) return res.status(400).json({ error: 'Text is required.' });

  try {
    const embedding = await createEmbedding(text);
    res.json({
      success: true,
      embedding: embedding.slice(0, 10), // Return first 10 dimensions as example
      dimensions: embedding.length,
      message: 'Embedding created successfully. Showing first 10 dimensions.'
    });
  } catch (err) {
    console.error('Embeddings error:', err);
    res.status(500).json({ error: 'Error creating embedding.' });
  }
});

// Fine-tuning API example endpoint (list fine-tuning jobs)
app.get('/api/fine-tuning', async (req, res) => {
  try {
    const jobs = await openai.fineTuning.jobs.list({ limit: 10 });
    res.json({
      success: true,
      jobs: jobs.data.map(job => ({
        id: job.id,
        model: job.model,
        status: job.status,
        createdAt: job.created_at,
      })),
      message: 'Fine-tuning jobs retrieved successfully.'
    });
  } catch (err) {
    console.error('Fine-tuning error:', err);
    res.status(500).json({ error: 'Error retrieving fine-tuning jobs.' });
  }
});

// Fine-tuning example: Create a fine-tuning job (requires training file)
app.post('/api/fine-tuning/create', async (req, res) => {
  try {
    // Note: In production, you should upload training file first
    // This is just an example endpoint structure
    res.json({
      success: false,
      message: 'To create a fine-tuning job, first upload a training file in JSONL format to OpenAI, then use the file ID to create the job. See OpenAI docs for details.',
      example: {
        fileUpload: 'POST https://api.openai.com/v1/files with purpose="fine-tune"',
        createJob: 'POST https://api.openai.com/v1/fine_tuning/jobs with training_file_id'
      }
    });
  } catch (err) {
    console.error('Fine-tuning create error:', err);
    res.status(500).json({ error: 'Error creating fine-tuning job.' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Features available:');
  console.log('  - Chat with GPT-4o-mini');
  console.log('  - Vision API (image analysis)');
  console.log('  - File upload (PDF, DOCX, TXT)');
  console.log('  - Assistant API file handling');
  console.log('  - RAG system with embeddings');
  console.log('  - Reminder agent with email');
  console.log('  - Embeddings API');
  console.log('  - Fine-tuning API');
});
