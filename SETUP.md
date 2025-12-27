# Quick Setup Guide

## Step 1: Install Dependencies

```bash
npm install
```

## Step 2: Create .env File

Create a `.env` file in the root directory with the following content:

```env
OPENAI_API_KEY=sk-proj-7Y6OqA3JZ9AXJ9p-bZ5-NB5JMuhdYs3M2k4TLnpYu24613ONpKTnPI5iMpOBWpXhrHuq8BLFbAT3B
SESSION_SECRET=your-secret-key-change-in-production
PORT=3000

# Optional: SMTP settings for reminder email functionality
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

**Important:** 
- Replace the API key if needed (the one above should work)
- For Gmail, use an [App Password](https://support.google.com/accounts/answer/185833), not your regular password
- For other email providers, adjust SMTP settings accordingly

## Step 3: Start the Server

```bash
npm start
```

Or for development with auto-reload:

```bash
npm run dev
```

## Step 4: Open in Browser

Navigate to: `http://localhost:3000`

## Testing Features

### 1. Basic Chat
- Type a message and press Enter
- The AI will respond using GPT-4o-mini

### 2. Vision (Image Analysis)
- Click the **📷 Image** button
- Select an image
- Enter a prompt (or leave empty for general description)
- The AI will analyze the image

### 3. File Upload & RAG
- Click the **📄 File** button
- Upload a PDF, DOCX, or TXT file
- Ask questions about the file content
- The system uses embeddings for semantic search (RAG)

### 4. Reminder Agent
- Click the **⏰ Reminder** button
- Enter: "Please remind me to call John on December 25th at 3pm"
- The AI will extract the task and schedule an email reminder

### 5. Embeddings
- Click the **🔢 Embeddings** button
- Enter text to convert to an embedding vector
- View the vector representation

### 6. Fine-tuning
- Click the **🎯 Fine-tuning** button
- View your fine-tuning jobs
- See example data in `examples/finetuning-example.jsonl`

## Troubleshooting

- **API errors**: Check your API key is correct and has necessary permissions
- **Email not sending**: Verify SMTP credentials and use App Password for Gmail
- **File upload fails**: Check file size and format (PDF, DOCX, TXT supported)
- **Port already in use**: Change PORT in .env file

