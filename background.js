// Background service worker for Job Tracker Extension

// ⚠️ IMPORTANT: Replace these with your actual values
const GEMINI_API_KEY = '';
const GOOGLE_APPS_SCRIPT_URL = '';

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'extractJobInfo') {
    extractJobInfo(request.content, request.url)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ error: error.message }));
    return true; // Required for async response
  }
  
  if (request.action === 'saveToSheet') {
    saveToGoogleSheet(request.data)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ error: error.message }));
    return true; // Required for async response
  }
});


// 
// AKfycbyRzboJk2pgavpQ4ieJbkW9Fm27QC2dYoyW0hqxL9gfyamgpIA2dP5qXZlynMcNf1hm

// Extract job info using Gemini API
async function extractJobInfo(pageContent, pageUrl) {
  try {
    const prompt = `You are a job application tracker assistant. Analyze the following job posting page content and extract:
1. Company Name (just the company name, no extra words)
2. Job Title/Role (the specific position being advertised)

Page URL: ${pageUrl}

Page Content:
${pageContent}

Respond ONLY with a JSON object in this exact format (no markdown, no code blocks, just the JSON):
{"company": "Company Name", "role": "Job Title"}

If you cannot find the information, use "Unknown Company" or "Unknown Role".`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: prompt
            }]
          }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 200,
          }
        })
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Gemini API error: ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    const generatedText = data.candidates[0]?.content?.parts[0]?.text;
    
    if (!generatedText) {
      throw new Error('No response from Gemini API');
    }

    // Clean the response and parse JSON
    let cleanedText = generatedText.trim();
    
    // Remove markdown code blocks if present
    cleanedText = cleanedText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    
    const jobInfo = JSON.parse(cleanedText);
    
    return {
      company: jobInfo.company || 'Unknown Company',
      role: jobInfo.role || 'Unknown Role'
    };
    
  } catch (error) {
    console.error('Error extracting job info:', error);
    
    // Fallback: try to extract from URL
    const urlBased = extractFromUrl(pageUrl);
    if (urlBased.company !== 'Unknown Company') {
      return urlBased;
    }
    
    throw new Error(`Could not extract job info: ${error.message}`);
  }
}

// Fallback: Extract basic info from URL
function extractFromUrl(url) {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname.replace('www.', '');
    
    // Common job board patterns
    const jobBoards = ['linkedin.com', 'indeed.com', 'greenhouse.io', 'lever.co', 'jobright.ai'];
    const isJobBoard = jobBoards.some(board => hostname.includes(board));
    
    let company = 'Unknown Company';
    
    if (hostname.includes('linkedin.com')) {
      // Try to extract company from LinkedIn URL
      const match = url.match(/\/company\/([^\/]+)/);
      if (match) {
        company = match[1].replace(/-/g, ' ');
      }
    } else if (hostname.includes('greenhouse.io')) {
      // Extract subdomain as company
      const subdomain = hostname.split('.')[0];
      if (subdomain !== 'boards') {
        company = subdomain;
      }
    } else if (!isJobBoard) {
      // Use domain name as company
      company = hostname.split('.')[0];
    }
    
    return {
      company: company.charAt(0).toUpperCase() + company.slice(1),
      role: 'Unknown Role'
    };
  } catch {
    return {
      company: 'Unknown Company',
      role: 'Unknown Role'
    };
  }
}

// Save job data to Google Sheet
async function saveToGoogleSheet(jobData) {
  try {
    const response = await fetch(GOOGLE_APPS_SCRIPT_URL, {
      method: 'POST',
      mode: 'no-cors', // Required for Google Apps Script
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(jobData)
    });

    // Note: no-cors mode means we can't read the response
    // If the request doesn't throw an error, we assume it worked
    return { success: true };
    
  } catch (error) {
    console.error('Error saving to Google Sheet:', error);
    throw new Error(`Failed to save to Google Sheet: ${error.message}`);
  }
}