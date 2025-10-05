// Popup script for Job Tracker Extension

const statusDiv = document.getElementById('status');
const saveJobBtn = document.getElementById('saveJobBtn');
const initialSection = document.getElementById('initial-section');
const formSection = document.getElementById('form-section');
const companyNameInput = document.getElementById('companyName');
const jobRoleInput = document.getElementById('jobRole');
const confirmBtn = document.getElementById('confirmBtn');
const cancelBtn = document.getElementById('cancelBtn');

let currentPageData = null;

// Show status message
function showStatus(message, type) {
  statusDiv.textContent = message;
  statusDiv.className = `status ${type}`;
  statusDiv.style.display = 'block';
  
  if (type === 'success' || type === 'error') {
    setTimeout(() => {
      statusDiv.style.display = 'none';
    }, 3000);
  }
}

// Show confirmation form
function showConfirmationForm(company, role, url) {
  companyNameInput.value = company;
  jobRoleInput.value = role;
  currentPageData = { url };
  
  initialSection.style.display = 'none';
  formSection.classList.add('active');
}

// Reset to initial state
function resetToInitial() {
  initialSection.style.display = 'block';
  formSection.classList.remove('active');
  currentPageData = null;
}

// Save Job button click
saveJobBtn.addEventListener('click', async () => {
  try {
    saveJobBtn.disabled = true;
    showStatus('Analyzing page with AI...', 'loading');
    
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab || !tab.id) {
      throw new Error('Could not access current tab');
    }
    
    // Send message to content script to get page content
    const response = await chrome.tabs.sendMessage(tab.id, { action: 'getPageContent' });
    
    if (!response || !response.content) {
      throw new Error('Could not extract page content');
    }
    
    // Send to background script for AI processing
    const result = await chrome.runtime.sendMessage({
      action: 'extractJobInfo',
      content: response.content,
      url: tab.url
    });
    
    if (result.error) {
      throw new Error(result.error);
    }
    
    // Show confirmation form
    showStatus('Review and confirm details', 'success');
    showConfirmationForm(result.company, result.role, tab.url);
    
  } catch (error) {
    console.error('Error:', error);
    showStatus(`Error: ${error.message}`, 'error');
  } finally {
    saveJobBtn.disabled = false;
  }
});

// Confirm and save to sheet
confirmBtn.addEventListener('click', async () => {
  try {
    const company = companyNameInput.value.trim();
    const role = jobRoleInput.value.trim();
    
    if (!company || !role) {
      showStatus('Please fill in all fields', 'error');
      return;
    }
    
    confirmBtn.disabled = true;
    showStatus('Saving to Google Sheet...', 'loading');
    
    // Send to background script to save to sheet
    const result = await chrome.runtime.sendMessage({
      action: 'saveToSheet',
      data: {
        company,
        role,
        url: currentPageData.url,
        date: new Date().toISOString().split('T')[0] // YYYY-MM-DD format
      }
    });
    
    if (result.error) {
      throw new Error(result.error);
    }
    
    showStatus('✓ Saved successfully!', 'success');
    
    // Reset after 1 second
    setTimeout(() => {
      resetToInitial();
    }, 1000);
    
  } catch (error) {
    console.error('Error:', error);
    showStatus(`Error: ${error.message}`, 'error');
  } finally {
    confirmBtn.disabled = false;
  }
});

// Cancel button
cancelBtn.addEventListener('click', () => {
  resetToInitial();
  showStatus('', '');
});