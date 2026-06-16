// State Management
let allData = []; // Full raw data response from API
let selectedIds = new Set();
let activeTypeFilter = 'all';
let searchQuery = '';

// DOM Elements
const timeline = document.getElementById('timeline');
const loadingView = document.getElementById('loading-view');
const errorView = document.getElementById('error-view');
const errorMessage = document.getElementById('error-message');
const emptyView = document.getElementById('empty-view');
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const retryBtn = document.getElementById('retry-btn');
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const lastUpdatedTime = document.getElementById('last-updated-time');
const selectAllBtn = document.getElementById('select-all-btn');
const clearAllBtn = document.getElementById('clear-all-btn');

// Floating Action Bar Elements
const floatingActionBar = document.getElementById('floating-action-bar');
const selectedCountNum = document.getElementById('selected-count-num');
const fabClearBtn = document.getElementById('fab-clear-btn');
const fabTweetBtn = document.getElementById('fab-tweet-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const modalCloseBtn = document.getElementById('modal-close-btn');
const composerCancelBtn = document.getElementById('composer-cancel-btn');
const composerPostBtn = document.getElementById('composer-post-btn');

// Theme Toggle
const themeToggle = document.getElementById('theme-toggle');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleaseNotes();
    setupEventListeners();
});

// Theme Logic
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
    }
}

function toggleTheme() {
    if (document.body.classList.contains('dark-theme')) {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        localStorage.setItem('theme', 'light');
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        localStorage.setItem('theme', 'dark');
    }
}

// Fetch Data from API
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading(true);
    showError(false);
    showEmpty(false);
    timeline.innerHTML = '';
    
    // Clear selection on refresh
    selectedIds.clear();
    updateFloatingActionBar();

    const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
    
    try {
        refreshIcon.classList.add('spinning');
        refreshBtn.disabled = true;
        
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const json = await response.json();
        
        if (json.error) {
            throw new Error(json.error);
        }
        
        allData = json.data || [];
        updateLastUpdatedTime(json.last_updated);
        updateFiltersCount();
        renderTimeline();
        
    } catch (err) {
        console.error('Error fetching release notes:', err);
        showError(true, err.message);
    } finally {
        showLoading(false);
        refreshIcon.classList.remove('spinning');
        refreshBtn.disabled = false;
    }
}

// Format Unix Timestamp
function updateLastUpdatedTime(timestamp) {
    if (!timestamp) {
        lastUpdatedTime.textContent = 'Never';
        return;
    }
    const date = new Date(timestamp * 1000);
    lastUpdatedTime.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' (' + date.toLocaleDateString() + ')';
}

// Count occurrences of each release type
function updateFiltersCount() {
    let counts = {
        all: 0,
        feature: 0,
        changed: 0,
        deprecated: 0,
        issue: 0,
        update: 0
    };
    
    allData.forEach(entry => {
        entry.items.forEach(item => {
            const type = item.type.toLowerCase();
            counts.all++;
            if (counts.hasOwnProperty(type)) {
                counts[type]++;
            } else {
                counts.update++;
            }
        });
    });
    
    document.getElementById('count-all').textContent = counts.all;
    document.getElementById('count-feature').textContent = counts.feature;
    document.getElementById('count-changed').textContent = counts.changed;
    document.getElementById('count-deprecated').textContent = counts.deprecated;
    document.getElementById('count-issue').textContent = counts.issue;
}

// Helper to filter and retrieve matching items
function getFilteredItems() {
    let results = [];
    
    allData.forEach(entry => {
        const matchingItems = entry.items.filter(item => {
            // Type Filter check
            if (activeTypeFilter !== 'all') {
                if (item.type.toLowerCase() !== activeTypeFilter) {
                    // Treat miscellaneous types as 'update' if selecting update filter
                    if (activeTypeFilter === 'update' && ['feature', 'changed', 'deprecated', 'issue'].includes(item.type.toLowerCase())) {
                        return false;
                    }
                    if (item.type.toLowerCase() !== activeTypeFilter) {
                        return false;
                    }
                }
            }
            
            // Search Query check
            if (searchQuery) {
                const searchLower = searchQuery.toLowerCase();
                const contentMatch = item.text.toLowerCase().includes(searchLower);
                const typeMatch = item.type.toLowerCase().includes(searchLower);
                const dateMatch = entry.date.toLowerCase().includes(searchLower);
                return contentMatch || typeMatch || dateMatch;
            }
            
            return true;
        });
        
        if (matchingItems.length > 0) {
            results.push({
                ...entry,
                items: matchingItems
            });
        }
    });
    
    return results;
}

// Render the main timeline UI
function renderTimeline() {
    const filteredData = getFilteredItems();
    
    if (filteredData.length === 0) {
        showEmpty(true);
        timeline.innerHTML = '';
        updateHeaderSelectionButtons(0);
        return;
    }
    
    showEmpty(false);
    
    let html = '';
    let totalRenderedItems = 0;
    
    filteredData.forEach(entry => {
        let entryCardsHtml = '';
        
        entry.items.forEach(item => {
            totalRenderedItems++;
            const isSelected = selectedIds.has(item.id);
            const cardClass = isSelected ? 'release-card selected' : 'release-card';
            const checkedAttr = isSelected ? 'checked' : '';
            const typeClass = item.type.toLowerCase();
            
            entryCardsHtml += `
                <div class="${cardClass}" data-item-id="${item.id}">
                    <div class="card-select-container">
                        <label class="custom-checkbox">
                            <input type="checkbox" data-checkbox-id="${item.id}" ${checkedAttr}>
                            <span class="checkmark"></span>
                        </label>
                    </div>
                    <div class="card-content-wrapper">
                        <div class="card-header-meta">
                            <span class="type-badge ${typeClass}">${item.type}</span>
                            <div class="card-actions">
                                <button class="card-action-btn copy-card-btn" title="Copy text" data-item-text="${encodeURIComponent(item.text)}">
                                    <svg class="icon" viewBox="0 0 24 24">
                                        <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0-2-.9-2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
                                    </svg>
                                </button>
                                <button class="card-action-btn tweet-card-btn" title="Tweet this update" data-tweet-id="${item.id}">
                                    <svg class="icon x-logo" viewBox="0 0 24 24">
                                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                                    </svg>
                                </button>
                            </div>
                        </div>
                        <div class="card-body">
                            ${item.content}
                        </div>
                    </div>
                </div>
            `;
        });
        
        html += `
            <div class="timeline-date-group">
                <div class="timeline-dot"></div>
                <h3 class="timeline-date-title">
                    ${entry.date}
                    <a href="${entry.link}" target="_blank" class="timeline-date-link" title="View official release notes">
                        <svg class="icon" viewBox="0 0 24 24">
                            <path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/>
                        </svg>
                    </a>
                </h3>
                <div class="timeline-cards">
                    ${entryCardsHtml}
                </div>
            </div>
        `;
    });
    
    timeline.innerHTML = html;
    updateHeaderSelectionButtons(totalRenderedItems);
    
    // Add dynamic listeners to the newly rendered elements
    attachCardListeners();
}

// Attach event listeners to timeline items
function attachCardListeners() {
    // Checkboxes click listener
    const checkboxes = timeline.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(cb => {
        cb.addEventListener('change', (e) => {
            const itemId = e.target.getAttribute('data-checkbox-id');
            const card = timeline.querySelector(`.release-card[data-item-id="${itemId}"]`);
            
            if (e.target.checked) {
                selectedIds.add(itemId);
                card.classList.add('selected');
            } else {
                selectedIds.delete(itemId);
                card.classList.remove('selected');
            }
            updateFloatingActionBar();
            checkHeaderSelectionState();
        });
    });

    // Copy to clipboard buttons
    const copyBtns = timeline.querySelectorAll('.copy-card-btn');
    copyBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const btnEl = e.currentTarget;
            const textToCopy = decodeURIComponent(btnEl.getAttribute('data-item-text'));
            
            navigator.clipboard.writeText(textToCopy).then(() => {
                const originalHtml = btnEl.innerHTML;
                btnEl.innerHTML = `
                    <svg class="icon" viewBox="0 0 24 24" style="color: var(--feature-color)">
                        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                    </svg>
                `;
                setTimeout(() => {
                    btnEl.innerHTML = originalHtml;
                }, 1500);
            }).catch(err => {
                console.error('Failed to copy text: ', err);
            });
        });
    });

    // Single card tweet buttons
    const tweetBtns = timeline.querySelectorAll('.tweet-card-btn');
    tweetBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const itemId = e.currentTarget.getAttribute('data-tweet-id');
            openTweetComposer([itemId]);
        });
    });
}

// Handle Select/Deselect Header Buttons Visibility
function updateHeaderSelectionButtons(renderedCount) {
    if (renderedCount === 0) {
        selectAllBtn.style.display = 'none';
        clearAllBtn.style.display = 'none';
        return;
    }
    
    checkHeaderSelectionState();
}

// Determine which button to show (Select All or Deselect All)
function checkHeaderSelectionState() {
    const filteredData = getFilteredItems();
    let allFilteredIds = [];
    filteredData.forEach(entry => {
        entry.items.forEach(item => {
            allFilteredIds.push(item.id);
        });
    });
    
    const allSelected = allFilteredIds.every(id => selectedIds.has(id));
    
    if (allSelected && allFilteredIds.length > 0) {
        selectAllBtn.style.display = 'none';
        clearAllBtn.style.display = 'block';
    } else {
        selectAllBtn.style.display = 'block';
        clearAllBtn.style.display = 'none';
    }
}

// Select all currently filtered cards
function selectAllFiltered() {
    const filteredData = getFilteredItems();
    filteredData.forEach(entry => {
        entry.items.forEach(item => {
            selectedIds.add(item.id);
            const card = timeline.querySelector(`.release-card[data-item-id="${item.id}"]`);
            if (card) {
                card.classList.add('selected');
                const checkbox = card.querySelector('input[type="checkbox"]');
                if (checkbox) checkbox.checked = true;
            }
        });
    });
    updateFloatingActionBar();
    checkHeaderSelectionState();
}

// Deselect all cards
function deselectAll() {
    selectedIds.clear();
    const cards = timeline.querySelectorAll('.release-card');
    cards.forEach(card => {
        card.classList.remove('selected');
        const checkbox = card.querySelector('input[type="checkbox"]');
        if (checkbox) checkbox.checked = false;
    });
    updateFloatingActionBar();
    checkHeaderSelectionState();
}

// Update Bottom Action Bar
function updateFloatingActionBar() {
    const count = selectedIds.size;
    selectedCountNum.textContent = count;
    
    if (count > 0) {
        floatingActionBar.classList.add('visible');
    } else {
        floatingActionBar.classList.remove('visible');
    }
}

// Open Tweet Composer Modal
function openTweetComposer(idsToTweet = []) {
    // If no ids specified, pull from the current multi-select list
    const targetIds = idsToTweet.length > 0 ? idsToTweet : Array.from(selectedIds);
    
    if (targetIds.length === 0) return;
    
    // Find selected items in allData
    let selectedItems = [];
    allData.forEach(entry => {
        entry.items.forEach(item => {
            if (targetIds.includes(item.id)) {
                selectedItems.push({
                    date: entry.date,
                    link: entry.link,
                    type: item.type,
                    text: item.text
                });
            }
        });
    });
    
    if (selectedItems.length === 0) return;
    
    let tweetDraft = '';
    
    if (selectedItems.length === 1) {
        const item = selectedItems[0];
        // Shorten text if needed to make space for handles and links
        let snippet = item.text;
        if (snippet.length > 160) {
            snippet = snippet.substring(0, 157) + '...';
        }
        
        tweetDraft = `📢 BigQuery Update (${item.date})\n\n[${item.type}] ${snippet}\n\nRead more details here:\n${item.link}\n#BigQuery #GCP`;
    } else {
        // Multi-select tweet template
        tweetDraft = `📢 New BigQuery Updates! \n\n`;
        
        // Show up to 3 updates, summarize the rest
        const limit = 3;
        for (let i = 0; i < Math.min(selectedItems.length, limit); i++) {
            const item = selectedItems[i];
            let itemText = item.text;
            if (itemText.length > 45) {
                itemText = itemText.substring(0, 42) + '...';
            }
            tweetDraft += `• [${item.type}] ${itemText}\n`;
        }
        
        if (selectedItems.length > limit) {
            tweetDraft += `• +${selectedItems.length - limit} more updates...\n`;
        }
        
        tweetDraft += `\nCheck out the full release hub:\nhttps://docs.cloud.google.com/bigquery/docs/release-notes\n#GoogleCloud #BigQuery`;
    }
    
    // Set textarea content and open modal
    tweetTextarea.value = tweetDraft;
    updateCharCounter();
    tweetModal.style.display = 'flex';
}

// Character Counter
function updateCharCounter() {
    const len = tweetTextarea.value.length;
    charCounter.textContent = len;
    
    if (len > 280) {
        charCounter.classList.add('danger');
        composerPostBtn.disabled = true;
        composerPostBtn.style.opacity = 0.5;
        composerPostBtn.style.cursor = 'not-allowed';
    } else {
        charCounter.classList.remove('danger');
        composerPostBtn.disabled = false;
        composerPostBtn.style.opacity = 1;
        composerPostBtn.style.cursor = 'pointer';
    }
}

// Redirect to Twitter Web Intent
function postToTwitter() {
    const tweetText = tweetTextarea.value;
    if (tweetText.length > 280) return;
    
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(intentUrl, '_blank', 'width=550,height=420');
    tweetModal.style.display = 'none';
}

// Setup Event Listeners
function setupEventListeners() {
    // Refresh feed button
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));

    // Theme Toggle click
    themeToggle.addEventListener('click', toggleTheme);

    // Search bar typing with input event
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        if (searchQuery) {
            searchClearBtn.style.display = 'block';
        } else {
            searchClearBtn.style.display = 'none';
        }
        renderTimeline();
    });

    // Search bar clear
    searchClearBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        searchClearBtn.style.display = 'none';
        renderTimeline();
    });

    // Sidebar Category Chips Filter click
    const filterContainer = document.getElementById('type-filters-container');
    filterContainer.addEventListener('click', (e) => {
        const chip = e.target.closest('.filter-chip');
        if (!chip) return;
        
        // Remove active from all chips
        filterContainer.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
        
        // Set current chip as active
        chip.classList.add('active');
        activeTypeFilter = chip.getAttribute('data-type');
        
        renderTimeline();
    });

    // Select All / Deselect All in Header
    selectAllBtn.addEventListener('click', selectAllFiltered);
    clearAllBtn.addEventListener('click', deselectAll);

    // Bottom Action Bar Buttons
    fabClearBtn.addEventListener('click', deselectAll);
    fabTweetBtn.addEventListener('click', () => openTweetComposer());

    // Modal Close operations
    modalCloseBtn.addEventListener('click', () => {
        tweetModal.style.display = 'none';
    });
    composerCancelBtn.addEventListener('click', () => {
        tweetModal.style.display = 'none';
    });
    
    // Close modal by clicking outside the card
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            tweetModal.style.display = 'none';
        }
    });

    // Modal Post button
    composerPostBtn.addEventListener('click', postToTwitter);

    // Textarea input event for live character counting
    tweetTextarea.addEventListener('input', updateCharCounter);
}

// Helper functions for layouts
function showLoading(show) {
    loadingView.style.display = show ? 'flex' : 'none';
}

function showError(show, msg = '') {
    errorView.style.display = show ? 'flex' : 'none';
    errorMessage.textContent = msg;
}

function showEmpty(show) {
    emptyView.style.display = show ? 'flex' : 'none';
}
