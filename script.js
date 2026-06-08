// Global variables
let currentAudio = null;
let currentPlayingAyah = null;

// Convert regular numbers to Eastern Arabic numerals
function toEasternArabicNumerals(number) {
    const easternNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return number.toString().split('').map(digit => easternNumerals[parseInt(digit)]).join('');
}

// Normalize text for fuzzy search (remove special characters, spaces, lowercase)
function normalizeText(text) {
    return text
        .toLowerCase()
        .replace(/[-'`"\s]/g, '')
        .trim();
}

// Initialize the page
document.addEventListener('DOMContentLoaded', function() {
    const currentPage = window.location.pathname.split('/').pop();
    
    if (currentPage === 'index.html' || currentPage === '') {
        loadSurahs();
        setupSearch();
    } else if (currentPage === 'surah.html') {
        loadSurahFromURL();
    }
});

// Load all surahs on the main page
function loadSurahs() {
    const grid = document.getElementById('surahsGrid');
    grid.innerHTML = '';
    
    surahs.forEach(surah => {
        const card = createSurahCard(surah);
        grid.appendChild(card);
    });
}

// Create a surah card element
function createSurahCard(surah) {
    const card = document.createElement('div');
    card.className = 'surah-card';
    card.onclick = () => openSurah(surah.number);
    
    card.innerHTML = `
        <div class="surah-number">${surah.number}</div>
        <div class="surah-name">${surah.name}</div>
        <div class="surah-arabic">${surah.arabicName}</div>
        <div class="surah-ayahs">${surah.ayahs} аятов</div>
        <div class="surah-type">${surah.type}</div>
    `;
    
    return card;
}

// Setup search functionality
function setupSearch() {
    const searchInput = document.getElementById('searchInput');
    
    searchInput.addEventListener('input', function() {
        searchSurahs();
    });
    
    searchInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchSurahs();
        }
    });
}

// Search surahs by name or number
function searchSurahs() {
    const searchInput = document.getElementById('searchInput');
    const query = normalizeText(searchInput.value);
    const grid = document.getElementById('surahsGrid');
    
    grid.innerHTML = '';
    
    // If query is empty, show all surahs
    if (!query) {
        loadSurahs();
        return;
    }
    
    const filteredSurahs = surahs.filter(surah => {
        const nameMatch = normalizeText(surah.name).includes(query);
        const arabicMatch = normalizeText(surah.arabicName).includes(query);
        const englishMatch = normalizeText(surah.englishName).includes(query);
        const numberMatch = surah.number.toString() === query;
        
        return nameMatch || arabicMatch || englishMatch || numberMatch;
    });
    
    if (filteredSurahs.length === 0) {
        grid.innerHTML = '<div class="no-results">Суры не найдены</div>';
        return;
    }
    
    filteredSurahs.forEach(surah => {
        const card = createSurahCard(surah);
        grid.appendChild(card);
    });
}

// Open a surah page
function openSurah(surahNumber) {
    window.location.href = `surah.html?surah=${surahNumber}`;
}

// Load surah from URL parameter
function loadSurahFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    const surahNumber = urlParams.get('surah');
    
    if (surahNumber) {
        loadSurahDetails(parseInt(surahNumber));
    }
}

// Load surah details with ayahs
async function loadSurahDetails(surahNumber) {
    const surah = surahs.find(s => s.number === surahNumber);
    
    if (!surah) {
        return;
    }
    
    // Update header
    document.getElementById('surahTitle').textContent = `${surah.number}. ${surah.name}`;
    document.getElementById('surahInfo').textContent = `${surah.arabicName} • ${surah.ayahs} аятов • ${surah.type}`;
    
    // Show loading state
    const container = document.getElementById('ayahsContainer');
    container.innerHTML = '<div class="no-results">Загрузка...</div>';
    
    try {
        // Fetch ayahs from API
        const response = await fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/ar.alafasy`);
        const data = await response.json();
        
        if (data.code === 200) {
            displayAyahs(data.data.ayahs, surahNumber);
        } else {
            container.innerHTML = '<div class="no-results">Ошибка загрузки суры</div>';
        }
    } catch (error) {
        console.error('Error loading surah:', error);
        container.innerHTML = '<div class="no-results">Ошибка загрузки. Проверьте подключение к интернету.</div>';
    }
}

// Display ayahs
function displayAyahs(ayahs, surahNumber) {
    const container = document.getElementById('ayahsContainer');
    container.innerHTML = '';
    
    ayahs.forEach((ayah, index) => {
        const ayahCard = createAyahCard(ayah, surahNumber, index + 1);
        container.appendChild(ayahCard);
    });
}

// Create an ayah card element
function createAyahCard(ayah, surahNumber, ayahNumber) {
    const card = document.createElement('div');
    card.className = 'ayah-card';
    card.id = `ayah-${ayahNumber}`;
    
    // Remove Bismillah from first ayah (except for Surah 1)
    let text = ayah.text;
    if (ayahNumber === 1 && surahNumber !== 1 && surahNumber !== 9) {
        text = text.replace('بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ', '');
    }
    
    card.innerHTML = `
        <div class="ayah-number">${toEasternArabicNumerals(ayahNumber)}</div>
        <div class="ayah-arabic">${text}</div>
        <div class="play-icon">
            <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z"/>
            </svg>
        </div>
    `;
    
    card.onclick = () => playAyahAudio(surahNumber, ayahNumber, card);
    
    return card;
}

// Play ayah audio
function playAyahAudio(surahNumber, ayahNumber, card) {
    // Stop currently playing audio if any
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
        if (currentPlayingAyah) {
            currentPlayingAyah.classList.remove('playing');
        }
    }
    
    // Update playing state
    card.classList.add('playing');
    currentPlayingAyah = card;
    
    // Create audio element
    const audioUrl = `https://everyayah.com/data/Alafasy_128kbps/${surahNumber.toString().padStart(3, '0')}${ayahNumber.toString().padStart(3, '0')}.mp3`;
    currentAudio = new Audio(audioUrl);
    
    // Handle audio events
    currentAudio.onended = () => {
        card.classList.remove('playing');
        currentPlayingAyah = null;
    };
    
    currentAudio.onerror = () => {
        card.classList.remove('playing');
        currentPlayingAyah = null;
        alert('Ошибка загрузки аудио. Попробуйте другой аят.');
    };
    
    // Play audio
    currentAudio.play().catch(error => {
        console.error('Error playing audio:', error);
        card.classList.remove('playing');
        currentPlayingAyah = null;
    });
}
