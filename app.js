// ========== GLOBAL STATE ==========
let currentUser = null;
let allDecks = [];
let currentDeck = null;
let currentCardIndex = 0;
let isCardFlipped = false;

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', function() {
    loadUsers();
    setupEventListeners();
});

function setupEventListeners() {
    const loginForm = document.getElementById('loginForm');
    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();
        login();
    });

    const fileInput = document.getElementById('fileInput');
    fileInput.addEventListener('change', function(e) {
        const fileName = e.target.files[0]?.name;
        if (fileName) {
            document.getElementById('fileName').textContent = '📎 ' + fileName;
            document.getElementById('fileName').classList.add('show');
        }
    });
}

// ========== AUTHENTICATION ==========
function loadUsers() {
    const stored = localStorage.getItem('users');
    if (!stored) {
        const defaultUsers = {};
        localStorage.setItem('users', JSON.stringify(defaultUsers));
    }
}

function login() {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    if (!username || !password) {
        showNotification('Please enter username and password', 'error');
        return;
    }

    const users = JSON.parse(localStorage.getItem('users'));
    const user = users[username];

    if (user && user.password === password) {
        currentUser = username;
        allDecks = user.decks || [];
        showNotification(`Welcome back, ${username}! 🎉`, 'success');
        setTimeout(showAppPage, 600);
    } else {
        showNotification('Invalid username or password', 'error');
    }
}

function signup() {
    const username = document.getElementById('signupUsername').value.trim();
    const password = document.getElementById('signupPassword').value;
    const confirm = document.getElementById('signupConfirm').value;

    if (!username || !password) {
        showNotification('Please fill all fields', 'error');
        return;
    }

    if (username.length < 3) {
        showNotification('Username must be at least 3 characters', 'error');
        return;
    }

    if (password.length < 6) {
        showNotification('Password must be at least 6 characters', 'error');
        return;
    }

    if (password !== confirm) {
        showNotification('Passwords do not match', 'error');
        return;
    }

    const users = JSON.parse(localStorage.getItem('users'));

    if (users[username]) {
        showNotification('Username already exists', 'error');
        return;
    }

    users[username] = { password: password, decks: [] };
    localStorage.setItem('users', JSON.stringify(users));
    showNotification('Account created! You can now login. 🎉', 'success');
    
    document.getElementById('signupUsername').value = '';
    document.getElementById('signupPassword').value = '';
    document.getElementById('signupConfirm').value = '';
    
    setTimeout(() => toggleLoginSignup(null), 800);
}

function toggleLoginSignup(e) {
    if (e) e.preventDefault();
    const form = document.getElementById('signupForm');
    form.classList.toggle('hidden');
}

function logout() {
    currentUser = null;
    allDecks = [];
    currentDeck = null;
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
    document.getElementById('signupForm').classList.add('hidden');
    showNotification('You have been logged out', 'success');
    setTimeout(showLoginPage, 400);
}

// ========== PAGE NAVIGATION ==========
function showLoginPage() {
    document.getElementById('loginPage').classList.add('active');
    document.getElementById('appPage').classList.remove('active');
}

function showAppPage() {
    document.getElementById('loginPage').classList.remove('active');
    document.getElementById('appPage').classList.add('active');
    document.getElementById('currentUser').textContent = `👤 ${currentUser}`;
    showDecksList();
    renderDecks();
}

function showUploadSection() {
    hideAllSections();
    document.getElementById('uploadSection').classList.add('active');
    document.getElementById('fileInput').value = '';
    document.getElementById('fileName').textContent = '';
    document.getElementById('fileName').classList.remove('show');
    document.getElementById('deckName').value = '';
    document.getElementById('deckDescription').value = '';
}

function showDecksList() {
    hideAllSections();
    document.getElementById('decksListSection').classList.add('active');
    renderDecks();
}

function showStudySection(deckIndex) {
    hideAllSections();
    currentDeck = allDecks[deckIndex];
    currentCardIndex = 0;
    isCardFlipped = false;
    
    document.getElementById('studySection').classList.add('active');
    document.getElementById('studyDeckName').textContent = currentDeck.name;
    
    renderCard();
    updateProgressBar();
}

function showEditSection(deckIndex) {
    hideAllSections();
    currentDeck = allDecks[deckIndex];
    
    document.getElementById('editSection').classList.add('active');
    document.getElementById('editDeckName').value = currentDeck.name;
    document.getElementById('editDeckDescription').value = currentDeck.description || '';
    
    renderEditCards();
}

function hideAllSections() {
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
}

// ========== FILE PROCESSING ==========
async function processDeck() {
    const fileInput = document.getElementById('fileInput');
    const deckName = document.getElementById('deckName').value.trim();
    const deckDescription = document.getElementById('deckDescription').value.trim();

    if (!deckName) {
        showNotification('Please enter a deck name', 'error');
        return;
    }

    if (!fileInput.files.length) {
        showNotification('Please select a file', 'error');
        return;
    }

    const file = fileInput.files[0];
    const fileName = file.name.toLowerCase();

    // Check file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
        showNotification('File too large. Maximum size is 10MB', 'error');
        return;
    }

    document.getElementById('loadingIndicator').style.display = 'flex';
    document.getElementById('processBtn').disabled = true;

    try {
        let text = '';

        if (fileName.endsWith('.txt')) {
            text = await readTextFile(file);
        } else if (fileName.endsWith('.pdf')) {
            showNotification('PDF support requires PDF.js library. Please use TXT or DOCX', 'info');
            return;
        } else if (fileName.endsWith('.docx')) {
            showNotification('DOCX support requires Mammoth.js library. Please use TXT', 'info');
            return;
        } else {
            throw new Error('Unsupported file format');
        }

        if (!text || text.trim().length === 0) {
            throw new Error('File is empty');
        }

        const cards = generateFlashcards(text);

        if (cards.length === 0) {
            showNotification('Could not generate flashcards from this document', 'error');
            return;
        }

        const newDeck = {
            id: Date.now(),
            name: deckName,
            description: deckDescription,
            cards: cards,
            createdAt: new Date().toISOString()
        };

        allDecks.push(newDeck);
        saveDecks();
        
        showNotification(`✅ Deck created with ${cards.length} flashcards!`, 'success');
        setTimeout(showDecksList, 800);
    } catch (error) {
        showNotification('Error processing file: ' + error.message, 'error');
        console.error(error);
    } finally {
        document.getElementById('loadingIndicator').style.display = 'none';
        document.getElementById('processBtn').disabled = false;
    }
}

function readTextFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsText(file);
    });
}

// ========== FLASHCARD GENERATION ==========
function generateFlashcards(text) {
    const cards = [];
    
    // Clean and normalize text
    text = text.replace(/\r\n/g, '\n').trim();
    
    // Split by multiple delimiters
    const sentences = text
        .split(/[.!?;:\n]+/)
        .map(s => s.trim())
        .filter(s => s.length > 15);

    // Create Q&A pairs from consecutive sentences
    for (let i = 0; i < Math.min(sentences.length - 1, 25); i++) {
        if (sentences[i].length > 0 && sentences[i + 1].length > 0) {
            cards.push({
                id: i,
                question: sentences[i],
                answer: sentences[i + 1]
            });
        }
    }

    // If we didn't get enough cards, try different approach
    if (cards.length < 5) {
        const phrases = text
            .split(/[.!?;\n:,—–-]+/)
            .map(s => s.trim())
            .filter(s => s.length > 10);

        for (let i = 0; i < Math.min(phrases.length - 1, 20); i++) {
            if (phrases[i].length > 0 && phrases[i + 1].length > 0) {
                cards.push({
                    id: i,
                    question: phrases[i],
                    answer: phrases[i + 1]
                });
            }
        }
    }

    return cards.slice(0, 50);
}

// ========== RENDERING ==========
function renderDecks() {
    const grid = document.getElementById('decksGrid');
    const empty = document.getElementById('emptyState');
    const sidebar = document.getElementById('decksList');

    grid.innerHTML = '';
    sidebar.innerHTML = '';

    if (allDecks.length === 0) {
        grid.style.display = 'none';
        empty.style.display = 'block';
        return;
    }

    grid.style.display = 'grid';
    empty.style.display = 'none';

    allDecks.forEach((deck, index) => {
        // Main grid card with animation delay
        const card = document.createElement('div');
        card.className = 'deck-card';
        card.style.animationDelay = `${index * 0.1}s`;
        card.innerHTML = `
            <div class="deck-card-icon">📚</div>
            <div class="deck-card-title">${escapeHtml(deck.name)}</div>
            <div class="deck-card-description">${escapeHtml(deck.description || 'No description added')}</div>
            <div class="deck-card-meta">
                <span class="deck-card-count">${deck.cards.length} cards</span>
                <button class="deck-card-button" onclick="showStudySection(${index})">Study</button>
            </div>
        `;
        grid.appendChild(card);

        // Sidebar item
        const item = document.createElement('div');
        item.className = 'deck-item';
        item.innerHTML = `
            <div class="deck-item-title">${escapeHtml(deck.name)}</div>
            <div class="deck-item-count">${deck.cards.length} cards</div>
        `;
        item.onclick = () => showStudySection(index);
        sidebar.appendChild(item);
    });
}

function renderCard() {
    if (!currentDeck || currentDeck.cards.length === 0) return;

    const card = currentDeck.cards[currentCardIndex];
    const total = currentDeck.cards.length;
    
    document.getElementById('cardProgress').textContent = `${currentCardIndex + 1}/${total}`;
    document.getElementById('cardQuestion').textContent = card.question;
    document.getElementById('cardAnswer').textContent = card.answer;
    
    // Reset flip state
    isCardFlipped = false;
    document.getElementById('cardInner').classList.remove('flipped');
    document.querySelector('.card-front').style.display = 'flex';
    document.querySelector('.card-back').style.display = 'none';
    
    // Animate card entrance
    const cardElement = document.getElementById('flashcard');
    cardElement.style.animation = 'none';
    setTimeout(() => {
        cardElement.style.animation = 'zoomIn 0.6s ease-out';
    }, 10);
}

function updateProgressBar() {
    const total = currentDeck.cards.length;
    const current = currentCardIndex + 1;
    const percentage = (current / total) * 100;
    document.getElementById('progressFill').style.width = percentage + '%';
}

function renderEditCards() {
    const container = document.getElementById('cardsEditList');
    container.innerHTML = '';

    currentDeck.cards.forEach((card, index) => {
        const item = document.createElement('div');
        item.className = 'card-edit-item';
        item.style.animationDelay = `${index * 0.05}s`;
        item.innerHTML = `
            <label>
                <span class="label-icon">❓</span>
                Card ${index + 1} - Question
            </label>
            <input type="text" id="q${index}" value="${escapeHtml(card.question)}">
            <label>
                <span class="label-icon">✅</span>
                Answer
            </label>
            <textarea id="a${index}">${escapeHtml(card.answer)}</textarea>
            <button type="button" class="btn-danger" onclick="removeCard(${index})">
                <span>🗑️</span>
                Remove Card
            </button>
        `;
        container.appendChild(item);
    });
}

// ========== STUDY CONTROLS ==========
function flipCard() {
    isCardFlipped = !isCardFlipped;
    document.getElementById('cardInner').classList.toggle('flipped');
    
    const front = document.querySelector('.card-front');
    const back = document.querySelector('.card-back');
    
    if (isCardFlipped) {
        front.style.display = 'none';
        back.style.display = 'flex';
    } else {
        front.style.display = 'flex';
        back.style.display = 'none';
    }
}

function nextCard() {
    if (currentCardIndex < currentDeck.cards.length - 1) {
        currentCardIndex++;
        renderCard();
        updateProgressBar();
    } else {
        showNotification('🎉 You\'ve reached the end! Great job!', 'success');
    }
}

function previousCard() {
    if (currentCardIndex > 0) {
        currentCardIndex--;
        renderCard();
        updateProgressBar();
    }
}

function editDeck() {
    const deckIndex = allDecks.findIndex(d => d.id === currentDeck.id);
    showEditSection(deckIndex);
}

function saveEditedDeck() {
    const deckIndex = allDecks.findIndex(d => d.id === currentDeck.id);
    
    const newName = document.getElementById('editDeckName').value.trim();
    if (!newName) {
        showNotification('Deck name cannot be empty', 'error');
        return;
    }
    
    allDecks[deckIndex].name = newName;
    allDecks[deckIndex].description = document.getElementById('editDeckDescription').value.trim();

    allDecks[deckIndex].cards.forEach((card, index) => {
        const q = document.getElementById(`q${index}`)?.value?.trim();
        const a = document.getElementById(`a${index}`)?.value?.trim();
        if (q) card.question = q;
        if (a) card.answer = a;
    });

    saveDecks();
    showNotification('✅ Deck updated successfully!', 'success');
    setTimeout(showDecksList, 800);
}

function removeCard(index) {
    if (confirm('Remove this card? This action cannot be undone.')) {
        currentDeck.cards.splice(index, 1);
        if (currentDeck.cards.length === 0) {
            showNotification('All cards removed. Deleting deck...', 'info');
            setTimeout(deleteDeck, 1000);
        } else {
            renderEditCards();
            showNotification('Card removed!', 'success');
        }
    }
}

function deleteDeck() {
    if (confirm(`Are you sure you want to delete "${currentDeck.name}"? This cannot be undone.`)) {
        const index = allDecks.findIndex(d => d.id === currentDeck.id);
        allDecks.splice(index, 1);
        saveDecks();
        showNotification('🗑️ Deck deleted!', 'success');
        setTimeout(showDecksList, 800);
    }
}

// ========== PERSISTENCE ==========
function saveDecks() {
    const users = JSON.parse(localStorage.getItem('users'));
    users[currentUser].decks = allDecks;
    localStorage.setItem('users', JSON.stringify(users));
}

// ========== NOTIFICATIONS ==========
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'success' ? 'linear-gradient(135deg, #4CAF50 0%, #45a049 100%)' : type === 'error' ? 'linear-gradient(135deg, #ff6b6b 0%, #ff5252 100%)' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'};
        color: white;
        border-radius: 12px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
        z-index: 10000;
        font-weight: 600;
        font-family: 'Poppins', sans-serif;
        font-size: 14px;
        animation: slideInUp 0.4s ease-out, slideOutUp 0.4s ease-out 2.6s forwards;
        max-width: 300px;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => notification.remove(), 3000);
}

// ========== UTILITIES ==========
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
    if (currentDeck && document.getElementById('studySection').classList.contains('active')) {
        if (e.key === 'ArrowLeft') previousCard();
        if (e.key === 'ArrowRight') nextCard();
        if (e.key === ' ') {
            e.preventDefault();
            flipCard();
        }
    }
});

// Welcome message
console.log('🎓 Welcome to FlashCard Master!');
console.log('💡 Keyboard shortcuts in study mode:');
console.log('   ← Previous Card');
console.log('   → Next Card');
console.log('   Space Flip Card');
