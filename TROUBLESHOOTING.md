# Troubleshooting Guide

## Issue: Can't Upload Images or Files

If you're having trouble uploading images or files, follow these steps:

### 1. Check Server is Running

Make sure the server is running:
```bash
npm start
```

You should see:
```
Server running on http://localhost:3000
Features available:
  - Chat with GPT-4o-mini
  - Vision API (image analysis)
  ...
```

### 2. Check Browser Console

Open your browser's developer console (F12) and check for any JavaScript errors:

1. Open the app in your browser
2. Press F12 to open Developer Tools
3. Go to the Console tab
4. Try clicking the Image or File buttons
5. Look for any error messages

### 3. Check Network Tab

1. In Developer Tools, go to the Network tab
2. Try uploading an image or file
3. Look for requests to `/api/upload-image` or `/api/upload-file`
4. Check if they return errors (status code should be 200)

### 4. Check Server Logs

When you try to upload, you should see in the terminal:
```
Image upload request received
File received: filename.jpg 12345 bytes
```

If you don't see these messages, the request isn't reaching the server.

### 5. Common Issues

#### Buttons Not Visible
- The buttons should be in the header: 📷 Image, 📄 File, etc.
- If you don't see them, refresh the page (Ctrl+F5 or Cmd+Shift+R)

#### File Selection Dialog Doesn't Open
- Make sure JavaScript is enabled in your browser
- Check the browser console for errors
- Try a different browser (Chrome, Firefox, Edge)

#### Upload Fails with Error
- Check the error message in the chat
- Verify your `.env` file has a valid `OPENAI_API_KEY`
- Check file size limits (20MB for images, 50MB for files)

#### API Errors
- Verify your OpenAI API key is valid
- Check if you have access to GPT-4 Vision models
- Check your OpenAI account has sufficient credits

### 6. Testing Steps

1. **Test Image Upload:**
   - Click the "📷 Image" button
   - Select a small image file (JPG, PNG)
   - Enter a prompt or leave empty
   - You should see "AI is typing..." indicator
   - Wait for the analysis

2. **Test File Upload:**
   - Click the "📄 File" button
   - Select a PDF, DOCX, or TXT file
   - You should see a confirmation message
   - Then you can ask questions about the file

### 7. Manual API Test

You can test the API endpoints directly using curl:

**Test Image Upload:**
```bash
curl -X POST http://localhost:3000/api/upload-image \
  -F "image=@path/to/your/image.jpg" \
  -F "prompt=What's in this image?"
```

**Test File Upload:**
```bash
curl -X POST http://localhost:3000/api/upload-file \
  -F "file=@path/to/your/document.pdf"
```

### 8. Environment Variables

Make sure your `.env` file exists and contains:
```env
OPENAI_API_KEY=sk-proj-...
SESSION_SECRET=your-secret
PORT=3000
```

### 9. Still Having Issues?

1. Clear browser cache and cookies
2. Try incognito/private browsing mode
3. Check if port 3000 is already in use
4. Verify all dependencies are installed: `npm install`
5. Check Node.js version (should be 14+): `node --version`

### Getting Help

If you're still having issues:
1. Check the server console for error messages
2. Check the browser console for JavaScript errors
3. Check the Network tab for failed requests
4. Share the error messages you're seeing

