// Content script - runs on every page

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageContent') {
    try {
      // Extract text content from the page
      // We'll get the main text content, focusing on visible text
      const pageText = document.body.innerText;
      
      // Get title
      const pageTitle = document.title;
      
      // Get meta description if available
      const metaDescription = document.querySelector('meta[name="description"]')?.content || '';
      
      // Get all heading text
      const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
        .map(h => h.innerText)
        .filter(text => text.trim().length > 0)
        .join(' | ');
      
      // Combine relevant content (limit to ~3000 chars to avoid token limits)
      const content = `
Title: ${pageTitle}
Description: ${metaDescription}
Headings: ${headings}
Content: ${pageText.substring(0, 2500)}
      `.trim();
      
      sendResponse({ content });
    } catch (error) {
      sendResponse({ error: error.message });
    }
    
    return true; // Required for async response
  }
});