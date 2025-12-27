# ChatGPT Clone - Advanced Features

A comprehensive ChatGPT clone built with Node.js/Express and OpenAI API, featuring vision, file handling, RAG, reminders, embeddings, and fine-tuning capabilities.

## Features ✨

1. **✅ Vision Capability** - Upload images and ask questions about them using GPT-4 Vision
2. **✅ File Upload** - Upload PDF, DOCX, TXT files and ask questions (with Assistant API support)
3. **✅ RAG System** - Chat with your files using embeddings for semantic search
4. **✅ Reminder Agent** - AI-powered reminder system that sends email reminders at specified times
5. **✅ Embeddings API** - Create text embeddings for semantic search and similarity
6. **✅ Fine-tuning API** - View and manage fine-tuning jobs
7. **✅ Chat Completions** - Standard chat interface with GPT-4o-mini

## Setup ✅

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the root directory:

```env
OPENAI_API_KEY=your-openai-api-key-here
SESSION_SECRET=your-secret-key-change-in-production
PORT=3000

# Optional: SMTP settings for reminder email functionality
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

**Note:** For Gmail, you'll need to use an [App Password](https://support.google.com/accounts/answer/185833) instead of your regular password.

### 3. Start the Server

Development mode (with auto-reload):
```bash
npm run dev
```

Production mode:
```bash
npm start
```

### 4. Open in Browser

Navigate to `http://localhost:3000`

## Usage Guide 📖

### Vision API (Image Analysis)

1. Click the **📷 Image** button
2. Select an image file (JPG, PNG, GIF, WEBP)
3. Enter a prompt describing what you want to know about the image
4. The AI will analyze the image and respond

**Example prompts:**
- "What objects do you see in this image?"
- "Describe the colors and composition"
- "What text is written in this image?"

### File Upload & RAG (Chat with Files)

1. Click the **📄 File** button
2. Upload a PDF, DOCX, or TXT file
3. The system will:
   - Upload to OpenAI Assistant API (if supported)
   - Parse and create embeddings for RAG
4. Ask questions about the file content

**How RAG works:**
- Documents are split into chunks
- Each chunk is converted to an embedding vector
- When you ask a question, it finds the most relevant chunks using cosine similarity
- The relevant context is used to generate accurate answers

### Reminder Agent

1. Click the **⏰ Reminder** button
2. Enter your reminder in natural language, for example:
   - "Please remind me to call John on December 25th at 3pm"
   - "Remind me to submit the report tomorrow at 9am"
3. Optionally enter your email (uses default from .env if not provided)
4. The AI will extract the task and date/time, and send you an email at the specified time

**How it works:**
- Uses GPT to parse natural language and extract task + date/time
- Stores reminders in memory (use a database in production)
- Runs a cron job every minute to check for due reminders
- Sends email notifications via SMTP

### Embeddings API

1. Click the **🔢 Embeddings** button
2. Enter any text you want to convert to an embedding vector
3. The system will:
   - Create an embedding using `text-embedding-3-small` model
   - Display the first 10 dimensions (full vector has 1536 dimensions)
   - Show the total number of dimensions

**Use cases:**
- Semantic search
- Similarity comparison
- Clustering
- Classification

### Fine-tuning API

1. Click the **🎯 Fine-tuning** button
2. View your existing fine-tuning jobs
3. To create a new fine-tuning job:
   - Prepare training data in JSONL format (see `examples/finetuning-example.jsonl`)
   - Upload the file to OpenAI using their API or dashboard
   - Use the file ID to create a fine-tuning job

**Example training data format:**
```jsonl
{"messages": [{"role": "system", "content": "You are a helpful assistant."}, {"role": "user", "content": "Hello"}, {"role": "assistant", "content": "Hi! How can I help you today?"}]}
```

## API Endpoints 🔌

### Chat
- `POST /api/chat` - Send a chat message

### Vision
- `POST /api/upload-image` - Upload and analyze an image

### Files
- `POST /api/upload-file` - Upload a file (PDF, DOCX, TXT)
- `POST /api/file-question` - Ask a question about an uploaded file

### Reminders
- `POST /api/reminder` - Create a new reminder

### Embeddings
- `POST /api/embeddings` - Create an embedding for text

### Fine-tuning
- `GET /api/fine-tuning` - List fine-tuning jobs
- `POST /api/fine-tuning/create` - Create a fine-tuning job (example endpoint)

## Project Structure 📁

```
chatgpt-clone/
├── server.js                 # Main server file
├── package.json              # Dependencies
├── .env                      # Environment variables (create this)
├── public/
│   └── index.html           # Frontend UI
├── views/
│   └── index.ejs            # EJS template (legacy)
├── uploads/                  # Uploaded files
├── logs/                     # Log files
├── embeddings/               # Embedding cache
└── examples/
    ├── finetuning-example.jsonl  # Example fine-tuning data
    └── rag-example.txt           # Example document for RAG
```

## Technologies Used 🛠️

- **Node.js** - Runtime environment
- **Express** - Web framework
- **OpenAI SDK** - Official OpenAI Node.js library
- **Multer** - File upload handling
- **PDF-Parse** - PDF text extraction
- **Mammoth** - DOCX text extraction
- **Sharp** - Image processing
- **Nodemailer** - Email sending
- **node-cron** - Task scheduling

## Important Notes ⚠️

1. **API Key Security**: Never commit your `.env` file or API keys to version control
2. **Production**: Use a proper database for reminders and session storage (currently in-memory)
3. **Rate Limits**: Be aware of OpenAI API rate limits and costs
4. **File Storage**: Consider using cloud storage (S3, etc.) for production
5. **Email Setup**: Configure SMTP properly for reminder functionality

## Troubleshooting 🔧

### Vision API not working
- Ensure you have access to GPT-4 Vision models
- Check that your API key has the necessary permissions

### Email reminders not sending
- Verify SMTP credentials in `.env`
- For Gmail, use an App Password, not your regular password
- Check firewall/network settings for SMTP port 587

### File upload issues
- Check file size limits (configure in multer if needed)
- Ensure uploads directory has write permissions

### Embeddings errors
- Verify API key has access to embeddings models
- Check rate limits if getting errors

## Next Steps 🚀

- Add database integration for persistent storage
- Implement vector database (Pinecone, Weaviate) for better RAG
- Add user authentication
- Implement streaming responses
- Add more file format support
- Create fine-tuning job creation UI
- Add reminder management interface

## License 📄

ISC

---

**Happy coding!** 🎉
